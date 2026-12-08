-- Paused while e-mail confirmation is off (auto-confirm would let anyone claim a listed address).
-- Admins are granted manually until confirmation is re-enabled with a proper SMTP provider.
create or replace function private.grant_pending_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  return new;
end; $$;
