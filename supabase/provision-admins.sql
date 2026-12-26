-- Manual owner-only provisioning after the three migrations.
-- Copy into the approved project's SQL Editor. Replace only the two UUID placeholders.
-- No passwords, API keys, user metadata or role claims are accepted here.
do $$
declare
  firdaus uuid := '<FIRDAUS_AUTH_UUID>'::uuid;
  karina uuid := '<KARINA_AUTH_UUID>'::uuid;
  person record;
begin
  lock table portfolio_private.admins in share row exclusive mode;
  if firdaus = karina or exists (
    select 1 from portfolio_private.admins
    where enabled and user_id not in (firdaus, karina)
  ) then
    raise exception 'Unexpected administrator binding. Stop and review the existing allowlist.';
  end if;
  for person in
    select * from (values
      (firdaus, 'nyambik132@gmail.com'),
      (karina, 'karinawys24@gmail.com')
    ) as approved(uid, address)
  loop
    if not exists (
      select 1 from auth.users
      where id=person.uid and lower(email)=person.address
        and email_confirmed_at is not null and deleted_at is null
        and (banned_until is null or banned_until<=now())
    ) then raise exception 'Both authentication IDs must match verified, active accounts.'; end if;
    insert into portfolio_private.admins as current_admin (user_id, approved_email, enabled)
      values (person.uid, person.address, true)
      on conflict (user_id) do update set approved_email=excluded.approved_email
      where current_admin.enabled and
        (current_admin.approved_email is null or current_admin.approved_email=excluded.approved_email);
    if not found then
      raise exception 'Disabled or conflicting administrator. Review before changing access.';
    end if;
  end loop;
end $$;

select user_id, approved_email, enabled from portfolio_private.admins
where enabled order by approved_email;
