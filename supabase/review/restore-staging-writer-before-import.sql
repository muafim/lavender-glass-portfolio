-- Staging only: karina-portfolio-staging (ytrsbbuezftkjtgsyokp).
-- Review copy. Use only in an explicit, single migration transaction.
do $preflight$
begin
  if (select count(*) from storage.objects) <> 44
     or (select md5(string_agg(id::text||':'||bucket_id||':'||name||':'||
                         (metadata->>'size'),',' order by id)) from storage.objects)
        is distinct from '361d52e21d78c75600c3f0871b83c08f' then
    raise exception 'Wrong staging inventory or changed objects';
  end if;
  if (select revision from portfolio_private.version where singleton)
        is distinct from 0 then
    raise exception 'Expected uninitialized staging';
  end if;
  if (select md5(replace(prosrc,chr(13),'')) from pg_proc
      where oid='portfolio_private.portfolio_commit(integer,jsonb,boolean)'::regprocedure)
        is distinct from 'a5ef87d688bc7778615ffc47e158035f' then
    raise exception 'Writer was modified or never installed';
  end if;
end $preflight$;

-- Restore only the prior routine definition. Its original statements are
-- inside the function body. Do not call the restored writer to undo data.
CREATE OR REPLACE FUNCTION portfolio_private.portfolio_commit(expected integer, batches jsonb, importing boolean DEFAULT false)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
end $function$;
