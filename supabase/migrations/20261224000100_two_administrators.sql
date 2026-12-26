begin;
-- Old rows never grant access until a project owner explicitly binds a verified UUID.
alter table portfolio_private.admins add column approved_email text unique
  check (approved_email in ('nyambik132@gmail.com','karinawys24@gmail.com'));

create or replace function portfolio_private.is_admin() returns boolean
language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from portfolio_private.admins a
    join auth.users u on u.id=a.user_id
    where a.enabled and a.user_id=(select auth.uid())
      and a.approved_email=lower(u.email) and u.email_confirmed_at is not null
      and u.deleted_at is null and (u.banned_until is null or u.banned_until<=now())
  )
$$;

-- Existing remote edits are never rewritten. Block stale destinations until reviewed.
alter table public.contact_settings add constraint portfolio_destination
 check ((fields->>'email') is not distinct from 'karinawys24@gmail.com') not valid;
alter policy public_read on public.contact_settings
 using (status='published' and fields->>'visible'='yes' and fields->>'email'='karinawys24@gmail.com');

create table portfolio_private.audit_log (
 id bigint generated always as identity primary key,
 happened_at timestamptz not null default clock_timestamp(),
 actor_id uuid not null,
 actor_email text not null,
 revision integer not null unique,
 changes jsonb not null
);
alter table portfolio_private.audit_log enable row level security;
revoke all on portfolio_private.audit_log from public, anon, authenticated;

-- Keep the existing graph writer inaccessible except through the audited wrapper.
alter function public.portfolio_commit(integer,jsonb,boolean) set schema portfolio_private;
revoke all on function portfolio_private.portfolio_commit(integer,jsonb,boolean) from public,anon,authenticated;

create function public.portfolio_commit(expected integer,batches jsonb,importing boolean default false)
returns integer language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid(); address text; previous jsonb; current_graph jsonb;
 saved integer; delta jsonb;
begin
 if not portfolio_private.is_admin() then raise insufficient_privilege; end if;
 select approved_email into strict address from portfolio_private.admins where user_id=actor and enabled for share;
 perform 1 from portfolio_private.version for update;
 previous:=public.portfolio_read(true);
 saved:=portfolio_private.portfolio_commit(expected,batches,importing);
 current_graph:=public.portfolio_read(true);
 -- Derive actual changed rows from the transaction. Store no JWTs, documents or draft text.
 with old_rows as (
  select t, x->>'id' id,coalesce(x->>'status','media') state,x
  from unnest(portfolio_private.content_tables() || array['media_assets']) t,
       lateral jsonb_array_elements(previous->t) x
 ), new_rows as (
  select t, x->>'id' id,coalesce(x->>'status','media') state,x
  from unnest(portfolio_private.content_tables() || array['media_assets']) t,
       lateral jsonb_array_elements(current_graph->t) x
 ), changed as (
  select t,id,state,
    case when n.x is null then 'remove'
         when state='media' then case when o.x is null then 'upload' else 'metadata' end
         when state='archived' then 'archive'
         when state='published' then 'publish'
         else 'draft' end as action
  from old_rows o full join new_rows n using(t,id,state)
  where o.x is distinct from n.x and (
    (o.x-'updated_at') is distinct from (n.x-'updated_at') or state<>'published'
    or not exists(select 1 from new_rows d where d.t=n.t and d.id=n.id and d.state='draft')
  )
 )
 select coalesce(jsonb_agg(to_jsonb(c) order by t,id,state),'[]') into delta from changed c;
 insert into portfolio_private.audit_log(actor_id,actor_email,revision,changes)
 values(actor,address,saved,jsonb_build_object('import',importing,'records',delta));
 return saved;
end $$;
revoke all on function public.portfolio_commit(integer,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.portfolio_commit(integer,jsonb,boolean) to authenticated;
notify pgrst, 'reload schema';
commit;
