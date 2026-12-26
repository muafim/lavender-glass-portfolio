-- Run only in a reviewed Supabase project. Each revision has independent values,
-- ordering and media references. Publishing is a single server transaction.
begin;
create schema if not exists portfolio_private;
revoke all on schema portfolio_private from public;
create table portfolio_private.admins (
 user_id uuid primary key references auth.users(id) on delete cascade,
 enabled boolean not null default true
);
alter table portfolio_private.admins enable row level security;
revoke all on portfolio_private.admins from anon, authenticated;
create function portfolio_private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
 select exists(select 1 from portfolio_private.admins where enabled and user_id=(select auth.uid()))
$$;
revoke all on function portfolio_private.is_admin() from public;
grant usage on schema portfolio_private to authenticated;
grant execute on function portfolio_private.is_admin() to authenticated;

create type public.portfolio_status as enum ('draft','published','archived');
create table public.media_assets (
 id text primary key, bucket text not null check(bucket in ('profile-images','project-images','company-logos','credentials','website-assets')),
 object_key text not null, mime text not null, bytes bigint not null check(bytes>=0),
 alt text not null default '', caption text not null default '',
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(bucket,object_key)
);
alter table public.media_assets enable row level security;
revoke all on public.media_assets from public,anon,authenticated;
grant select,insert,update,delete on public.media_assets to authenticated;
create policy manage_assets on public.media_assets for all to authenticated
 using ((select portfolio_private.is_admin())) with check ((select portfolio_private.is_admin()));

-- Keep media metadata private. Published rows contain just the selected asset IDs and public copy.
do $$
declare t text;
begin
 foreach t in array array['profiles','hero_settings','about_sections','expertise','skills','tools','projects',
 'project_media','project_sections','work_experiences','education','organizations','organization_roles',
 'committees','certifications','publications','contact_settings','site_settings','project_redirects']
 loop
 execute format('create table public.%I (
  id text not null, status public.portfolio_status not null default ''draft'',
  display_order integer not null default 0 check(display_order>=0),
  fields jsonb not null check(jsonb_typeof(fields)=''object''),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  primary key(id,status)
 )', t);
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public, anon, authenticated',t);
 execute format('grant select on public.%I to anon,authenticated',t);
 execute format('grant insert,update,delete on public.%I to authenticated',t);
 execute format('create policy public_read on public.%I for select to anon,authenticated using(status=''published'')',t);
 execute format('create policy admin_write on public.%I for all to authenticated using ((select portfolio_private.is_admin())) with check ((select portfolio_private.is_admin()))',t);
 end loop;
end $$;
alter table public.contact_settings add constraint omit_hidden_contact check (
 status<>'published' or fields->>'visible'='yes' or fields='{}'::jsonb
);
alter table public.projects add column slug text generated always as (fields->>'slug') stored not null,
 add constraint slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$');
create unique index current_project_slug on public.projects(slug) where status='published';
alter table public.project_media add column project_id text not null,
 add column asset_id text not null references public.media_assets(id) on delete restrict,
 add foreign key(project_id,status) references public.projects(id,status) on delete cascade;
alter table public.project_sections add column project_id text not null,
 add foreign key(project_id,status) references public.projects(id,status) on delete cascade;
alter table public.project_redirects add column project_id text not null,
 add foreign key(project_id,status) references public.projects(id,status) on delete cascade;
alter table public.hero_settings add column profile_id text not null,
 add foreign key(profile_id,status) references public.profiles(id,status) on delete cascade;
alter table public.organization_roles add column organization_id text not null,
 add foreign key(organization_id,status) references public.organizations(id,status) on delete cascade;
-- All buckets private. A server resolver must verify live use before signing a URL.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 select b,b,false,10485760,case when b='credentials' then array['image/png','image/jpeg','image/webp','application/pdf']
 else array['image/png','image/jpeg','image/webp'] end
 from unnest(array['profile-images','project-images','company-logos','credentials','website-assets']) b;
create policy portfolio_admin_storage on storage.objects for all to authenticated
 using (bucket_id in ('profile-images','project-images','company-logos','credentials','website-assets') and (select portfolio_private.is_admin()))
 with check (bucket_id in ('profile-images','project-images','company-logos','credentials','website-assets') and (select portfolio_private.is_admin()));
commit;
