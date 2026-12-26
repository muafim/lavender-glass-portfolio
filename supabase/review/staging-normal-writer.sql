-- REVIEW ONLY. karina-portfolio-staging (ytrsbbuezftkjtgsyokp).
-- After the one-time import has been independently verified.
-- Submit the entire file in one transaction, only on karina-portfolio-staging.
-- The installed writer and revision must still match the reviewed handoff.
do $preflight$
begin
  if (select revision from portfolio_private.version where singleton for update) is distinct from 1
     or (select count(*) from public.media_assets) <> 44
     or (select count(*) from public.projects where status='published') <> 10
     or (select count(*) from public.work_experiences where status='published') <> 9
     or (select count(*) from portfolio_private.audit_log where revision=1) <> 1
     or (select jsonb_array_length(private_state->'order') from portfolio_private.version where singleton) is distinct from 91
     or (select md5(replace(prosrc,chr(13),'')) from pg_proc
         where oid='portfolio_private.portfolio_commit(integer,jsonb,boolean)'::regprocedure)
         is distinct from 'a5ef87d688bc7778615ffc47e158035f' then
    raise exception 'Expected the verified, unchanged first import';
  end if;
  if not exists (
    select 1 from pg_proc w join pg_proc p on w.proowner=p.proowner
    where w.oid='public.portfolio_commit(integer,jsonb,boolean)'::regprocedure
      and p.oid='portfolio_private.portfolio_commit(integer,jsonb,boolean)'::regprocedure
      and w.prosecdef and w.proconfig @> array['search_path=""']
      and has_function_privilege('authenticated',w.oid,'execute')
      and not has_function_privilege('anon',w.oid,'execute')
      and not has_function_privilege('authenticated',p.oid,'execute')
      and not has_function_privilege('anon',p.oid,'execute')
  ) then raise exception 'Unexpected CMS permissions'; end if;
end $preflight$;

-- Only the existing audited SECURITY DEFINER wrapper may reach this writer.
-- It checks the verified UUID and email and holds a lock on the revision.
create or replace function portfolio_private.portfolio_commit(
  expected integer, batches jsonb, importing boolean default false
) returns integer language plpgsql security invoker set search_path='' as $normal$
declare
  tables constant text[] := portfolio_private.content_tables();
  children constant text[] := array['hero_settings','organization_roles','project_media','project_sections','project_redirects'];
  t text; rows_json jsonb; cols text; updates text; prior jsonb; proposed jsonb := '{}';
  old_group jsonb; new_group jsonb;
  state jsonb := batches->'private_state'; target text; changed integer; ids text[]; refs jsonb;
  intent jsonb := batches->'intent'; op text := intent->>'action'; module_name text := intent->>'module';
  desired text; source_status text;
  requested int; old_work int; old_live int; work_slot int; live_slot int;
  move_work boolean; move_live boolean;
begin
  if portfolio_private.is_admin() is not true then raise insufficient_privilege; end if;
  if importing is distinct from false or expected is null or expected < 1 then
    raise exception 'Regular edits only';
  end if;
  perform 1 from portfolio_private.version where singleton and revision=expected for update;
  if not found then raise exception 'Stale revision' using errcode='40001'; end if;
  if jsonb_typeof(batches) is distinct from 'object'
     or jsonb_typeof(state->'order') is distinct from 'array'
     or jsonb_typeof(state->'media') is distinct from 'array'
     or jsonb_typeof(state->'details') is distinct from 'object'
     or batches - (tables || array['private_state','media_assets','intent']) <> '{}'::jsonb then
    raise exception 'Invalid CMS snapshot';
  end if;

  prior := public.portfolio_read(true);
  -- Normalize dates and types using only existing, allowlisted row types.
  -- The adapter omits empty arrays. Missing parents and assets are never removals.
  foreach t in array tables || array['media_assets'] loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x) - ''slug''),''[]'')
      from jsonb_populate_recordset(null::public.%I,$1) x', t)
      into rows_json using coalesce(batches->t,'[]');
    proposed := proposed || jsonb_build_object(t,rows_json);
    if exists (select 1 from jsonb_array_elements(rows_json) n
               group by n->>'id',n->>'status' having count(*)>1)
      then raise exception 'Duplicate row key'; end if;
  end loop;
  foreach t in array tables || array['media_assets'] loop
    if t = any(children) then continue; end if;
    if t='tools' then continue; end if;
    old_group := prior->t;
    new_group := proposed->t;
    -- One Skills & Tools editor can move an existing ID between these tables.
    if t='skills' then
      old_group := old_group || (prior->'tools');
      new_group := new_group || (proposed->'tools');
    end if;
    if exists(
      select 1 from jsonb_array_elements(old_group) p
      where not exists (
        select 1 from jsonb_array_elements(new_group) n
        where n->>'id'=p->>'id'
          and (t='media_assets' or p->>'status'<>'published'
               or n->>'status' in ('published','archived'))
      )
    ) then raise exception 'Missing record or implicit unpublish in %', t; end if;
    if t <> 'media_assets' and exists(
      select 1 from jsonb_array_elements(new_group) n group by n->>'id'
      having count(*)>count(distinct n->>'status') or (count(*)>1 and bool_or(n->>'status'='archived'))
    ) then raise exception 'Invalid record states'; end if;
    if t in ('profiles','about_sections','contact_settings','site_settings') and
      (select count(*) from jsonb_array_elements(new_group) n where n->>'status'='published') <> 1
      then raise exception 'Missing or duplicate required section'; end if;
  end loop;
  if exists (
    select 1 from unnest(tables || array['media_assets']) k, lateral jsonb_array_elements(proposed->k) x
    where not (k=any(children)) group by x->>'id'
    having count(distinct case when k='tools' then 'skills' else k end)>1
  ) then raise exception 'Record ID belongs to multiple modules'; end if;
  select array_agg(distinct x->>'id' order by x->>'id') into ids
    from unnest(tables) t1 cross join lateral jsonb_array_elements(proposed->t1) x
    where not (t1=any(children));
  if ids is distinct from array(select v from jsonb_array_elements_text(state->'order') v order by v)
     or ids is distinct from array(select v from jsonb_object_keys(state->'details') v order by v)
     or array(select x->>'id' from jsonb_array_elements(proposed->'media_assets') x order by 1)
        is distinct from array(select v from jsonb_array_elements_text(state->'media') v order by v) then
    raise exception 'Invalid ordering or media inventory';
  end if;
  -- The adapter stores display positions separately. Existing inventory IDs
  -- retain their relative order even when a new record or file is added.
  foreach t in array array['order','media'] loop
    if prior->'private_state'->t is distinct from (
      select coalesce(jsonb_agg(v order by ord),'[]')
      from jsonb_array_elements_text(state->t) with ordinality a(v,ord)
      where (prior->'private_state'->t) ? v
    ) then raise exception 'Unrelated inventory order change'; end if;
  end loop;

  -- One logical record per save. Allow sibling order shifts only. Child rows
  -- belong to their parent; a redirect belongs to its project, not its slug.
  with old_rows as (
    select k,x->>'id' id,coalesce(x->>'status','media') st,
      case when k in ('project_media','project_sections') then x else x-'slug'-'display_order' end row_data
    from unnest(tables || array['media_assets']) k, lateral jsonb_array_elements(prior->k) x
  ), new_rows as (
    select k,x->>'id' id,coalesce(x->>'status','media') st,
      case when k in ('project_media','project_sections') then x else x-'slug'-'display_order' end row_data
    from unnest(tables || array['media_assets']) k, lateral jsonb_array_elements(proposed->k) x
  ), delta as (
    select k,o.row_data old_row,n.row_data new_row from old_rows o full join new_rows n using(k,id,st)
    where o.row_data is distinct from n.row_data
  ), owners as (
    select distinct coalesce(x->>'project_id',x->>'profile_id',x->>'organization_id',x->>'id') id
    from delta, lateral (values(old_row),(new_row)) r(x) where x is not null
  )
  select count(*),min(id) into changed,target from owners;
  -- The authenticated wrapper authorizes the actor. The transient intent
  -- identifies the one command and is never persisted in private_state.
  if changed=0 and intent is not null then
    target := intent->>'id';
  elsif changed<>1 or target is null then
    raise exception 'Expected one changed record';
  end if;
  if exists(select 1 from jsonb_array_elements(proposed->'media_assets') a where a->>'id'=target) then
    if intent is not null or changed<>1 then raise exception 'Invalid media edit'; end if;
    if state-'media' is distinct from (prior->'private_state')-'media' or exists (
      select 1 from unnest(tables) k, lateral jsonb_array_elements(prior->k) p
       where not exists(select 1 from jsonb_array_elements(proposed->k) n where n=p-'slug')
    )
      then raise exception 'Unrelated order or metadata change'; end if;
  else
    if jsonb_typeof(intent) is distinct from 'object'
       or intent->>'id' is distinct from target or op is null or op not in ('draft','publish','archive')
       or module_name is null or not (module_name=any(tables)) or module_name=any(children)
       or module_name='tools' or jsonb_typeof(intent->'children') is distinct from 'array'
       or jsonb_typeof(intent->'position') is distinct from 'number'
       or intent->>'position' !~ '^[0-9]{1,5}$'
    then raise exception 'Expected explicit edit intent'; end if;
    requested := (intent->>'position')::integer;
    old_group := prior->module_name;
    new_group := proposed->module_name;
    if module_name='skills' then
      old_group := old_group || (prior->'tools');
      new_group := new_group || (proposed->'tools');
    end if;
    desired := case op when 'draft' then 'draft' when 'publish' then 'published' else 'archived' end;
    if not exists(select 1 from jsonb_array_elements(new_group) n
                  where n->>'id'=target and n->>'status'=desired)
       or (op<>'draft' and exists(select 1 from jsonb_array_elements(new_group) n
                  where n->>'id'=target and n->>'status'<>desired))
       or (op='archive' and not exists(select 1 from jsonb_array_elements(old_group) p
                  where p->>'id'=target and p->>'status'<>'archived'))
    then raise exception 'Invalid target or transition'; end if;

    -- Draft edits may only change the shared modification timestamp on the
    -- published version. Archive carries the working copy, including its
    -- children, into the archive. Published redirects retire on archive.
    if op in ('draft','archive') then
      source_status := case when op='draft' then 'published'
        when exists(select 1 from jsonb_array_elements(old_group) p
                    where p->>'id'=target and p->>'status'='draft') then 'draft'
        else 'published' end;
      foreach t in array tables loop
        if op='archive' and t='project_redirects' then continue; end if;
        if (select coalesce(jsonb_agg(x-'updated_at'-'status'-'slug' order by x->>'id'),'[]')
            from jsonb_array_elements(prior->t) x
            where coalesce(x->>'project_id',x->>'profile_id',x->>'organization_id',x->>'id')=target
              and x->>'status'=source_status)
           is distinct from
           (select coalesce(jsonb_agg(x-'updated_at'-'status'-'slug' order by x->>'id'),'[]')
            from jsonb_array_elements(proposed->t) x
            where coalesce(x->>'project_id',x->>'profile_id',x->>'organization_id',x->>'id')=target
              and x->>'status'=case when op='draft' then 'published' else 'archived' end)
        then raise exception 'Transition changed protected version in %',t; end if;
      end loop;
    end if;

    -- Match the independent list of expected child keys, including statuses.
    -- An edited parent alone never grants permission to drop a child.
    if array(select k||':'||(x->>'status')||':'||(x->>'id')
             from unnest(children) k, lateral jsonb_array_elements(proposed->k) x
             where coalesce(x->>'project_id',x->>'profile_id',x->>'organization_id')=target order by 1)
       is distinct from array(select v from jsonb_array_elements_text(intent->'children') v order by v)
      then raise exception 'Incomplete or unexpected child records'; end if;

    if exists (
      select 1 from jsonb_each(prior#>'{private_state,details}') d
      where d.key<>target and (d.value-'position') is distinct from ((state->'details'->d.key)-'position')
    ) then raise exception 'Unrelated record metadata changed'; end if;
    if exists (
      select 1 from jsonb_each(state->'details') d
      where jsonb_typeof(d.value->'position') is distinct from 'number'
        or d.value->>'position' !~ '^[0-9]{1,5}$'
    ) then raise exception 'Invalid record position'; end if;

    -- Only the named module may move. The three dependent tables mirror
    -- their parent's position and do not define a separate sibling list.
    if exists (
      select 1 from unnest(tables) k, lateral jsonb_array_elements(prior->k) p
      join lateral jsonb_array_elements(proposed->k) n
        on n->>'id'=p->>'id' and n->>'status'=p->>'status'
      where not (k=any(children)) and (case when k='tools' then 'skills' else k end)<>module_name
        and (p->'display_order' is distinct from n->'display_order' or
             (prior#>'{private_state,details}')->(p->>'id')->'position'
               is distinct from state->'details'->(p->>'id')->'position')
    ) then raise exception 'Unrelated order change'; end if;
    if exists (
      select 1 from (values ('hero_settings','profiles','profile_id'),
        ('organization_roles','organizations','organization_id'),
        ('project_redirects','projects','project_id')) m(child,parent,fk),
        lateral jsonb_array_elements(proposed->m.child) c
      where not exists(select 1 from jsonb_array_elements(proposed->m.parent) p
        where p->>'id'=c->>m.fk and p->>'status'=c->>'status' and p->'display_order'=c->'display_order')
    ) then raise exception 'Unrelated child order change'; end if;

    -- Replay repository.position() from the locked prior graph. Rank the
    -- siblings without the target, then insert it once at the clamped slot.
    -- Stable ties use the previous inventory order, never client array order.
    old_work := (prior#>'{private_state,details}')->target->>'position';
    select (p->>'display_order')::int into old_live from jsonb_array_elements(old_group) p
      where p->>'id'=target and p->>'status'='published';
    move_work := op<>'archive' and old_work is distinct from requested;
    move_live := op='publish' and old_live is distinct from requested;
    if module_name in ('profiles','about_sections','contact_settings','site_settings') and move_work
      then raise exception 'Permanent section cannot move'; end if;
    select least(greatest(requested,1),count(distinct p->>'id')+1),
           least(greatest(requested,1),count(*) filter(where p->>'status'='published')+1)
      into work_slot, live_slot from jsonb_array_elements(old_group) p where p->>'id'<>target;
    if changed=0 and not ((move_work and old_work is distinct from work_slot)
                          or (move_live and old_live is distinct from live_slot))
      then raise exception 'Expected one changed record'; end if;
    if exists (
      with siblings as (
        select a.id,a.ord,((prior#>'{private_state,details}')->a.id->>'position')::int w,
          max((x->>'display_order')::int) filter(where x->>'status'='published') l,
          bool_and(x->>'status'='published') clean
        from jsonb_array_elements_text(prior#>'{private_state,order}') with ordinality a(id,ord)
        join jsonb_array_elements(old_group) x on x->>'id'=a.id
        where a.id<>target group by a.id,a.ord
      ), ranked as (
        select *,row_number() over(order by w,ord) wi,row_number() over(order by l nulls last,ord) li
        from siblings
      ), shifted as (
        select *,case when move_work then wi+(wi>=work_slot)::int else w end nw,
                 case when move_live and l is not null then li+(li>=live_slot)::int else l end nl
        from ranked
      ), expected_positions as (
        select id,case when clean and l is distinct from nl then nl else nw end work_pos,nl live_pos
          from shifted
        union all select target,case when move_work then work_slot else old_work end,
          case when op='archive' then null when move_live then live_slot else old_live end
      )
      select 1 from jsonb_array_elements(new_group) n left join expected_positions e on e.id=n->>'id'
      where e.id is null or (state->'details'->e.id->>'position')::int is distinct from e.work_pos
        or (n->>'display_order')::int is distinct from
           (case when n->>'status'='published' then e.live_pos else e.work_pos end)
    ) then raise exception 'Unrelated order change or invalid sibling shift'; end if;
  end if;

  -- Keep object paths, file contents and original flags immutable.
  if exists (
    select 1 from jsonb_populate_recordset(null::public.media_assets,proposed->'media_assets') n
    left join public.media_assets o on o.id=n.id
    where (o.id is not null and
      (o.bucket,o.object_key,o.original,o.mime,o.bytes,o.created_at)
       is distinct from (n.bucket,n.object_key,n.original,n.mime,n.bytes,n.created_at))
       or (o.id is null and (n.original or n.object_key !~ '^files/[a-zA-Z0-9_-]+[.](webp|png|jpg|pdf)$'
         or n.mime not in ('image/webp','image/png','image/jpeg','application/pdf')
         or (n.mime='application/pdf' and n.bucket<>'credentials') or n.bytes not between 1 and 4194304))
       or not exists(select 1 from storage.objects f where f.bucket_id=n.bucket and f.name=n.object_key
          and (f.metadata->>'size')::bigint=n.bytes)
  ) then raise exception 'Missing or changed media object'; end if;

  -- Retire only obsolete versions or child keys owned by this record.
  -- Children first, so foreign-key cascades have no surviving children to clear.
  foreach t in array children || (select array_agg(k) from unnest(tables) k where not (k=any(children))) loop
    execute format('delete from public.%I o
      where coalesce(to_jsonb(o)->>''project_id'',to_jsonb(o)->>''profile_id'',
                     to_jsonb(o)->>''organization_id'',o.id)=$1
        and not exists(select 1 from jsonb_array_elements($2) n
          where n->>''id''=o.id and n->>''status''=o.status::text)',t)
      using target, proposed->t;
  end loop;

  -- Upsert only changed keys, in parent-first order. Never rewrite a generated column.
  foreach t in array array['media_assets'] || tables loop
    select jsonb_agg(n) into rows_json from jsonb_array_elements(proposed->t) n
      where not exists(select 1 from jsonb_array_elements(prior->t) p where p-'slug'=n);
    if rows_json is null then continue; end if;
    select string_agg(quote_ident(column_name),',' order by ordinal_position),
           string_agg(format('%1$I=excluded.%1$I',column_name),',' order by ordinal_position)
             filter(where column_name not in ('id','status'))
      into cols,updates from information_schema.columns
      where table_schema='public' and table_name=t and is_generated='NEVER';
    execute format('insert into public.%1$I as o (%2$s)
      select %2$s from jsonb_populate_recordset(null::public.%1$I,$1)
      on conflict (%3$s) do update set %4$s
      where (to_jsonb(o)-''slug'') is distinct from (to_jsonb(excluded)-''slug'')',
      t,cols,case when t='media_assets' then 'id' else 'id,status' end,updates)
      using rows_json;
  end loop;

  if exists(select 1 from public.projects p where p.status='published'
     and not exists(select 1 from public.project_media m where m.project_id=p.id and m.status=p.status))
     or exists(select 1 from public.profiles p where not exists(
       select 1 from public.hero_settings h where h.profile_id=p.id and h.status=p.status))
     or exists(select 1 from public.organizations p where not exists(
       select 1 from public.organization_roles h where h.organization_id=p.id and h.status=p.status))
  then raise exception 'Missing required child records'; end if;

  -- Only drop usage links that no surviving record references.
  with needed as (
    select v.value asset_id,x->>'status' st
    from unnest(tables) k, lateral jsonb_array_elements(proposed->k) x,
      lateral jsonb_each_text(x->'fields') v
    where v.key in ('photo','logo','partnerLogo','document','cover','favicon','shareImage','cv')
      and coalesce(v.value,'')<>''
    union select asset_id,status::text from public.project_media
  ) select coalesce(jsonb_agg(jsonb_build_object('asset_id',asset_id,'status',st)),'[]') into refs from needed;
  delete from portfolio_private.media_use u
   where exists (
     select 1 from unnest(tables) k, lateral jsonb_array_elements(prior->k) x
     where coalesce(x->>'project_id',x->>'profile_id',x->>'organization_id',x->>'id')=target
       and x->>'status'=u.status::text
       and (x->>'asset_id'=u.asset_id or exists (
         select 1 from jsonb_each_text(x->'fields') v
          where v.key in ('photo','logo','partnerLogo','document','cover','favicon','shareImage','cv')
            and v.value=u.asset_id
       ))
   ) and not exists(select 1 from jsonb_populate_recordset(null::portfolio_private.media_use,refs) j
                    where j.asset_id=u.asset_id and j.status=u.status);
  insert into portfolio_private.media_use(asset_id,status)
    select asset_id,status from jsonb_populate_recordset(null::portfolio_private.media_use,refs)
    on conflict do nothing;
  update portfolio_private.version set revision=expected+1,private_state=state
    where singleton and revision=expected;
  if not found then raise exception 'Stale revision' using errcode='40001'; end if;
  return expected+1;
end
$normal$;
revoke all on function portfolio_private.portfolio_commit(integer,jsonb,boolean) from public,anon,authenticated;
