-- payment_events is written only by the service-role webhook (which bypasses RLS).
-- With RLS on and no policy, anon/authenticated already get nothing. Make that explicit and
-- let admins read the log for auditing. No INSERT/UPDATE/DELETE policy = still service-role only.
create policy "payment events admin read" on public.payment_events for select to authenticated
  using (private.is_admin());
comment on table public.payment_events is 'Append-only webhook log. Writes: service role only (no write policy by design). Reads: admins only.';
