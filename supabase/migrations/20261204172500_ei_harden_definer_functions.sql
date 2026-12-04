-- Security advisor fix: definer functions must not be callable via the REST API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;
alter function public.is_seller_owner(uuid) set schema private;
revoke execute on function private.is_seller_owner(uuid) from public;
grant execute on function private.is_seller_owner(uuid) to anon, authenticated;
