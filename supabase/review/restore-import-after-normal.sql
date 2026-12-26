-- REVIEW ONLY. karina-portfolio-staging (ytrsbbuezftkjtgsyokp).
-- Restore the import-only definition only before the first normal save.
-- Run in a separate atomic transaction. This never rewinds committed data.
do $preflight$
begin
  if (select revision from portfolio_private.version where singleton for update) is distinct from 1
     or (select count(*) from portfolio_private.audit_log) <> 1
     or (select count(*) from storage.objects) <> 44
     or (select md5(string_agg(id::text||':'||bucket_id||':'||name||':'||
                         (metadata->>'size'),',' order by id)) from storage.objects)
         is distinct from '361d52e21d78c75600c3f0871b83c08f'
     or not exists (
       select 1 from pg_proc p join pg_proc w on w.proowner=p.proowner
       where p.oid='portfolio_private.portfolio_commit(integer,jsonb,boolean)'::regprocedure
         and w.oid='public.portfolio_commit(integer,jsonb,boolean)'::regprocedure
         and not p.prosecdef and p.proconfig @> array['search_path=""']
         and w.prosecdef and w.proconfig @> array['search_path=""']
         and not has_function_privilege('authenticated',p.oid,'execute')
         and not has_function_privilege('anon',p.oid,'execute')
         and md5(replace(p.prosrc,chr(13),''))='9881abb3f4e4970fcd5aed8134fd7368'
     ) then raise exception 'Expected unchanged normal writer at revision one'; end if;
end $preflight$;

CREATE OR REPLACE FUNCTION portfolio_private.portfolio_commit(expected integer, batches jsonb, importing boolean DEFAULT false)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $writer$
declare
  t text;
  rows_json jsonb;
  columns_sql text;
  counts constant jsonb := '{
    "profiles":1,"hero_settings":1,"about_sections":1,"expertise":4,
    "skills":23,"tools":13,"projects":10,"project_sections":58,
    "project_media":20,"project_redirects":0,"work_experiences":9,
    "education":1,"organizations":4,"organization_roles":4,
    "committees":14,"certifications":7,"publications":2,
    "contact_settings":1,"site_settings":1,"media_assets":44
  }';
  occupied boolean;
begin
  if portfolio_private.is_admin() is not true then
    raise insufficient_privilege;
  end if;
  if importing is not true or expected is distinct from 0
     or jsonb_typeof(batches) is distinct from 'object' then
    raise exception 'Initial import only';
  end if;
  perform 1 from portfolio_private.version
    where singleton = true and revision = 0 for update;
  if not found then raise exception 'Staging already initialized'; end if;
  if jsonb_array_length(batches#>'{private_state,order}') is distinct from 91
     or jsonb_array_length(batches#>'{private_state,media}') is distinct from 44
     or (batches#>>'{contact_settings,0,fields,email}') is distinct from 'karinawys24@gmail.com'
     or (batches#>>'{contact_settings,0,fields,visible}') is distinct from 'yes' then
    raise exception 'Unexpected source or contact';
  end if;

  lock table portfolio_private.media_use in share row exclusive mode;
  if exists(select 1 from portfolio_private.media_use) then
    raise exception 'Existing media references';
  end if;
  foreach t in array array['media_assets'] || portfolio_private.content_tables() loop
    if not (counts ? t) then raise exception 'Unknown table'; end if;
    execute format('lock table public.%I in share row exclusive mode',t);
    execute format('select exists(select 1 from public.%I)',t) into occupied;
    rows_json := coalesce(batches->t,'[]'::jsonb);
    if occupied or jsonb_array_length(rows_json) is distinct from (counts->>t)::integer then
      raise exception 'Occupied table or unexpected count in %',t;
    end if;
    if t <> 'media_assets' and exists (
      select 1 from jsonb_array_elements(rows_json) r
      where (r->>'status') is distinct from 'published'
    ) then raise exception 'Unexpected publication state'; end if;
  end loop;

  if (select count(*) from storage.objects) <> 44 or
     (select md5(string_agg(id::text||':'||bucket_id||':'||name||':'||
                         (metadata->>'size'),',' order by id)) from storage.objects)
       is distinct from '361d52e21d78c75600c3f0871b83c08f' or exists (
    select 1 from jsonb_to_recordset(batches->'media_assets')
      m(bucket text,object_key text,mime text,bytes bigint)
    where m.object_key !~ '^files/[a-zA-Z0-9_-]+[.](webp|png|jpg)$'
       or m.mime not in ('image/webp','image/png','image/jpeg')
       or m.bytes not between 1 and 10485760
       or not exists (
         select 1 from storage.objects o where o.bucket_id=m.bucket and o.name=m.object_key
           and (o.metadata->>'size')::bigint=m.bytes
       )
  ) then raise exception 'Unexpected staging media'; end if;

  foreach t in array array['media_assets'] || portfolio_private.content_tables() loop
    rows_json := coalesce(batches->t,'[]'::jsonb);
    select string_agg(quote_ident(column_name),',' order by ordinal_position)
      into columns_sql from information_schema.columns
      where table_schema='public' and table_name=t and is_generated='NEVER';
    execute format('insert into public.%1$I(%2$s)
      select %2$s from jsonb_populate_recordset(null::public.%1$I,$1)',t,columns_sql)
      using rows_json;
    if t <> 'media_assets' then
      execute format('insert into portfolio_private.media_use(asset_id,status)
        select distinct v.value,r.status from public.%I r, lateral jsonb_each_text(r.fields) v
        where v.key in (''photo'',''logo'',''partnerLogo'',''document'',''cover'',''favicon'',''shareImage'',''cv'')
        and coalesce(v.value,'''')<>'''' on conflict do nothing',t);
    end if;
  end loop;
  insert into portfolio_private.media_use(asset_id,status)
    select distinct asset_id,status from public.project_media on conflict do nothing;

  update portfolio_private.version
     set revision = 1, private_state = batches->'private_state'
   where singleton = true and revision = 0 and expected = 0 and importing is true;
  if not found then raise exception 'Stale revision'; end if;
  return 1;
end
$writer$;
