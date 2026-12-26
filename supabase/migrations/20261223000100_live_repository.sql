-- The application uses a publishable key and the caller's JWT. Only this checked RPC
-- may change the relational content graph. Storage writes are authorized separately.
begin;
alter table public.media_assets
  add column filename text not null default '',
  add column category text not null default 'Website',
  add column original boolean not null default false;
alter table public.contact_settings drop constraint omit_hidden_contact;
drop policy public_read on public.contact_settings;
create policy public_read on public.contact_settings for select to anon,authenticated
  using (status='published' and fields->>'visible'='yes');

create table portfolio_private.version (
  singleton boolean primary key default true check(singleton),
  revision integer not null default 0,
  private_state jsonb not null default '{}'
);
insert into portfolio_private.version default values;
create table portfolio_private.media_use (
  asset_id text references public.media_assets(id) on delete restrict,
  status public.portfolio_status not null,
  primary key(asset_id,status)
);
alter table portfolio_private.version enable row level security;
alter table portfolio_private.media_use enable row level security;
revoke all on portfolio_private.version,portfolio_private.media_use from public, anon, authenticated;
grant select on portfolio_private.version to authenticated;
create policy read_version on portfolio_private.version for select to authenticated
  using ((select portfolio_private.is_admin()));

create function public.portfolio_is_admin() returns boolean
  language sql stable security invoker set search_path='' as $$
  select portfolio_private.is_admin()
$$;

-- Published objects can be read by path. The catalog and draft-only files stay private.
create function portfolio_private.readable(b text,k text) returns boolean
  language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.media_assets m join portfolio_private.media_use u on u.asset_id=m.id
                where m.bucket=b and m.object_key=k and u.status='published')
$$;
grant usage on schema portfolio_private to anon;
revoke all on function portfolio_private.readable(text,text) from public;
grant execute on function portfolio_private.readable(text,text) to anon, authenticated;
create function public.portfolio_asset(asset text) returns jsonb
  language sql stable security definer set search_path='' as $$
  select jsonb_build_object('bucket',bucket,'object_key',object_key,'mime',mime)
  from public.media_assets m where id=asset and
    (portfolio_private.readable(bucket,object_key) or portfolio_private.is_admin())
$$;

drop policy portfolio_admin_storage on storage.objects;
create policy portfolio_read_files on storage.objects for select to anon,authenticated
  using (portfolio_private.readable(bucket_id,name));
create policy portfolio_admin_files on storage.objects for select to authenticated
  using (bucket_id in ('profile-images','project-images','company-logos','credentials','website-assets')
    and (select portfolio_private.is_admin()));
create policy portfolio_new_file on storage.objects for insert to authenticated
  with check ((select portfolio_private.is_admin())
    and bucket_id in ('profile-images','project-images','company-logos','credentials','website-assets')
    and name ~ '^files/[a-zA-Z0-9_-]+[.](webp|png|jpg|pdf)$'
    and (name not like '%.pdf' or bucket_id='credentials'));
-- No update policy. Replacements use a new object. Files become removable only
-- after their metadata has been detached by a successful content transaction.
create policy portfolio_remove_file on storage.objects for delete to authenticated
  using ((select portfolio_private.is_admin())
    and bucket_id in ('profile-images','project-images','company-logos','credentials','website-assets')
    and not exists(select 1 from public.media_assets m where m.bucket=bucket_id and m.object_key=name));

create function portfolio_private.content_tables() returns text[]
 language sql immutable set search_path='' as $$
 select array['profiles','hero_settings','about_sections','expertise','skills','tools','projects',
 'project_sections','project_media','project_redirects','work_experiences','education','organizations',
 'organization_roles','committees','certifications','publications','contact_settings','site_settings']
$$;
revoke all on function portfolio_private.content_tables() from public;
grant execute on function portfolio_private.content_tables() to anon,authenticated;

do $$
declare t text;
begin
 foreach t in array portfolio_private.content_tables() || array['media_assets'] loop
   execute format('revoke insert,update,delete on public.%I from anon,authenticated',t);
 end loop;
end $$;

-- SECURITY INVOKER keeps RLS active. Even admin clients must explicitly request the draft graph.
create function public.portfolio_read(editing boolean default false) returns jsonb
 language plpgsql stable security invoker set search_path='' as $$
declare t text; rows_json jsonb; result jsonb:='{}';
begin
 if editing then
   if not portfolio_private.is_admin() then raise insufficient_privilege; end if;
   select jsonb_build_object('revision',revision,'private_state',private_state)
     into result from portfolio_private.version;
   result:=result||jsonb_build_object('media_assets',(select coalesce(jsonb_agg(m order by m.created_at desc,m.id),'[]')
     from public.media_assets m));
 end if;
 foreach t in array portfolio_private.content_tables() loop
   execute format('select coalesce(jsonb_agg(r order by display_order, id),''[]'') from public.%I r
     where $1 or (status=''published'' and ($2<>''contact_settings'' or fields->>''visible''=''yes''))',t)
     into rows_json using editing,t;
   result:=result||jsonb_build_object(t,rows_json);
 end loop;
 return result;
end $$;

-- Serialize writers on a singleton row. All inserts, removals and the revision
-- increment roll back together. A first import can never replace an occupied database.
create function public.portfolio_commit(expected integer, batches jsonb, importing boolean default false)
returns integer language plpgsql security definer set search_path='' as $$
declare current_revision integer; t text; occupied boolean; columns_sql text; rows_json jsonb;
begin
 if not portfolio_private.is_admin() then raise insufficient_privilege; end if;
 select revision into current_revision from portfolio_private.version for update;
 if expected is distinct from current_revision then raise exception 'stale revision' using errcode='40001'; end if;
 if importing and current_revision<>0 then raise exception 'already initialized'; end if;
 if current_revision=0 then
   foreach t in array portfolio_private.content_tables() || array['media_assets'] loop
     execute format('select exists(select from public.%I)',t) into occupied;
     if occupied then raise exception 'existing data requires manual reconciliation'; end if;
   end loop;
 end if;
 if jsonb_typeof(batches) is distinct from 'object' then raise exception 'invalid batches'; end if;
 foreach t in array array['profiles','hero_settings','about_sections','contact_settings','site_settings'] loop
   if (select count(*) from jsonb_array_elements(batches->t) x where x->>'status'='published')<>1 then
     raise exception 'missing or duplicate required section';
   end if;
 end loop;
 -- Protect original assets, immutable paths, and all currently used objects, including drafts.
 if exists(
   select 1 from public.media_assets m
   left join jsonb_to_recordset(batches->'media_assets') as n(id text,bucket text,object_key text,original boolean)
     on n.id=m.id
   where (n.id is null and (m.original or exists(select 1 from portfolio_private.media_use u where u.asset_id=m.id)))
      or (n.id is not null and (n.bucket,n.object_key,n.original) is distinct from (m.bucket,m.object_key,m.original))
 ) then raise exception 'asset in use or immutable'; end if;
 if exists(
   select 1 from jsonb_to_recordset(batches->'media_assets') m(bucket text,object_key text,mime text,bytes bigint)
   where m.object_key !~ '^files/[a-zA-Z0-9_-]+[.](webp|png|jpg|pdf)$'
     or m.mime not in ('image/webp','image/png','image/jpeg','application/pdf')
     or (m.mime='application/pdf' and m.bucket<>'credentials') or m.bytes not between 1 and 10485760
     or not exists(select 1 from storage.objects o where o.bucket_id=m.bucket and o.name=m.object_key)
 ) then raise exception 'storage object missing or invalid'; end if;

 delete from portfolio_private.media_use;
 foreach t in array portfolio_private.content_tables() || array['media_assets'] loop
   execute format('delete from public.%I',t);
 end loop;
 foreach t in array array['media_assets'] || portfolio_private.content_tables() loop
   rows_json:=coalesce(batches->t,'[]');
   select string_agg(quote_ident(column_name),',' order by ordinal_position) into columns_sql
     from information_schema.columns where table_schema='public' and table_name=t and is_generated='NEVER';
   execute format('insert into public.%1$I(%2$s) select %2$s from jsonb_populate_recordset(null::public.%1$I,$1)',t,columns_sql)
     using rows_json;
   if t <> 'media_assets' then
     execute format('insert into portfolio_private.media_use
       select distinct v.value,r.status from public.%I r, lateral jsonb_each_text(r.fields) v
       where v.key in (''photo'',''logo'',''partnerLogo'',''document'',''cover'',''favicon'',''shareImage'',''cv'')
       and coalesce(v.value,'''')<>'''' on conflict do nothing',t);
   end if;
 end loop;
 insert into portfolio_private.media_use select distinct asset_id,status from public.project_media on conflict do nothing;
 update portfolio_private.version set revision=current_revision+1,private_state=coalesce(batches->'private_state','{}');
 return current_revision+1;
end $$;
revoke all on function public.portfolio_is_admin(),public.portfolio_asset(text),public.portfolio_read(boolean),
  public.portfolio_commit(integer,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.portfolio_asset(text),public.portfolio_read(boolean) to anon,authenticated;
grant execute on function public.portfolio_is_admin(),public.portfolio_commit(integer,jsonb,boolean) to authenticated;
notify pgrst, 'reload schema';
commit;
