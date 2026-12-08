-- Admin access granted automatically to listed e-mails, but only once the e-mail is confirmed
-- (an unconfirmed sign-up with someone else's address never becomes admin).
create table private.pending_admins (email text primary key);
revoke all on private.pending_admins from public, anon, authenticated;

create or replace function private.grant_pending_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.email_confirmed_at is not null and exists (select 1 from private.pending_admins pa where pa.email = lower(new.email)) then
    insert into public.admins (user_id) values (new.id) on conflict do nothing;
    delete from private.pending_admins where email = lower(new.email);
  end if;
  return new;
end; $$;
revoke execute on function private.grant_pending_admin() from public;

create trigger trg_grant_pending_admin
  after insert or update of email_confirmed_at on auth.users
  for each row execute function private.grant_pending_admin();
-- (the owner's e-mail is inserted into private.pending_admins directly, not in version control)
