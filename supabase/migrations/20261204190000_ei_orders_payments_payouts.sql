-- Orders, payments (AppyPay), commission and payouts.
-- Model (ADR-001): buyer pays Ei once per checkout; Ei keeps commission + shipping and pays each store
-- (products - commission) after the Ei courier collects the sub-order.

-- ---------- platform settings (singleton) ----------
create table public.platform_settings (
  id smallint primary key default 1 check (id = 1),
  commission_rate numeric(5,4) not null default 0.10 check (commission_rate between 0 and 0.5),
  signup_fee_kz numeric(14,2) not null default 0 check (signup_fee_kz >= 0),
  ship_moto_kz numeric(14,2) not null default 7000,
  ship_car_kz numeric(14,2) not null default 30000,
  free_shipping_from_kz numeric(14,2) not null default 300000,
  payment_ttl_minutes int not null default 2880 check (payment_ttl_minutes between 5 and 10080),
  updated_at timestamptz not null default now()
);
insert into public.platform_settings (id) values (1);
create trigger trg_platform_settings_updated before update on public.platform_settings for each row execute function public.set_updated_at();
alter table public.platform_settings enable row level security;
create policy "settings public read" on public.platform_settings for select to anon, authenticated using (true);
create policy "settings admin update" on public.platform_settings for update to authenticated using (private.is_admin()) with check (private.is_admin());

-- ---------- sellers / products additions ----------
alter table public.sellers add column commission_rate numeric(5,4) check (commission_rate is null or commission_rate between 0 and 0.5);
alter table public.products add column bulky boolean not null default false; -- large volume: car delivery only

-- sellers cannot change their own commission
create or replace function private.guard_seller_update() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  missing text[];
  nif_ok boolean;
begin
  if private.is_admin() then
    if new.status is distinct from old.status and new.status in ('active','rejected') then
      new.reviewed_at := now();
      new.reviewed_by := (select auth.uid());
      new.verified := (new.status = 'active');
    end if;
    return new;
  end if;

  new.verified := old.verified;
  new.rating := old.rating;
  new.reviewed_at := old.reviewed_at;
  new.reviewed_by := old.reviewed_by;
  new.review_notes := old.review_notes;
  new.commission_rate := old.commission_rate;

  if new.status is distinct from old.status then
    if not (old.status in ('draft','rejected') and new.status = 'pending_review') then
      raise exception 'seller_status_transition_not_allowed' using errcode = '42501';
    end if;
    select (sp.nif is not null) into nif_ok from public.seller_private sp where sp.seller_id = new.id;
    if not coalesce(nif_ok, false) then
      raise exception 'seller_nif_required' using errcode = '23514';
    end if;
    select array(
      select d from unnest(private.required_seller_docs(new.kind)) d
      where not exists (select 1 from public.seller_documents sd where sd.seller_id = new.id and sd.doc_type = d)
    ) into missing;
    if array_length(missing, 1) > 0 then
      raise exception 'seller_documents_missing: %', array_to_string(missing, ',') using errcode = '23514';
    end if;
    new.submitted_at := now();
  elsif old.status in ('pending_review','active') and (new.kind is distinct from old.kind or new.legal_name is distinct from old.legal_name) then
    raise exception 'seller_locked_during_review' using errcode = '42501';
  end if;
  return new;
end; $$;

-- ---------- orders ----------
create sequence public.order_number_seq start 10001;
alter table public.orders drop constraint orders_payment_method_check;
alter table public.orders drop constraint orders_status_check;
alter table public.orders
  add column number text not null unique default ('EI-' || nextval('public.order_number_seq')),
  add column subtotal_kz numeric(14,2) not null default 0 check (subtotal_kz >= 0),
  add column shipping_kz numeric(14,2) not null default 0 check (shipping_kz >= 0),
  add column shipping_method text not null default 'moto' check (shipping_method in ('moto','car','pickup')),
  add column commission_kz numeric(14,2) not null default 0 check (commission_kz >= 0),
  add column buyer_phone text,
  add column expires_at timestamptz,
  add column paid_at timestamptz;
alter table public.orders add constraint orders_payment_method_check check (payment_method in ('gpo','reference'));
alter table public.orders add constraint orders_status_check check (status in ('pending_payment','paid','delivered','cancelled','expired','refunded'));
alter table public.orders add constraint orders_total_check check (total_kz = subtotal_kz + shipping_kz);
alter sequence public.order_number_seq owned by public.orders.number;
create index orders_pending_expiry_idx on public.orders(expires_at) where status = 'pending_payment';

-- per-store sub-order (what the store prepares and what gets paid out)
create table public.order_sellers (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  seller_id uuid not null references public.sellers(id) on delete restrict,
  status text not null default 'pending_payment' check (status in ('pending_payment','paid','ready','collected','delivered','cancelled')),
  subtotal_kz numeric(14,2) not null check (subtotal_kz >= 0),
  commission_rate numeric(5,4) not null,
  commission_kz numeric(14,2) not null check (commission_kz >= 0),
  net_kz numeric(14,2) not null check (net_kz >= 0),
  ready_at timestamptz,
  collected_at timestamptz,
  delivered_at timestamptz,
  payout_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (order_id, seller_id),
  check (net_kz = subtotal_kz - commission_kz)
);
create trigger trg_order_sellers_updated before update on public.order_sellers for each row execute function public.set_updated_at();
create index order_sellers_seller_idx on public.order_sellers(seller_id, created_at desc);
create index order_sellers_payable_idx on public.order_sellers(seller_id) where payout_id is null and status in ('collected','delivered');
alter table public.order_sellers enable row level security;

-- ---------- payments ----------
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  provider text not null default 'appypay',
  method text not null check (method in ('gpo','reference')),
  amount_kz numeric(14,2) not null check (amount_kz > 0),
  status text not null default 'pending' check (status in ('pending','success','failed','expired','refunded','amount_mismatch')),
  merchant_tx_id text not null unique,          -- our id sent to AppyPay (idempotency)
  provider_charge_id text unique,               -- AppyPay charge id
  phone text,
  reference_entity text,
  reference_number text,
  expires_at timestamptz,
  paid_at timestamptz,
  failure_reason text,
  raw jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_payments_updated before update on public.payments for each row execute function public.set_updated_at();
create index payments_order_idx on public.payments(order_id, created_at desc);
create unique index payments_one_success_per_order on public.payments(order_id) where status = 'success';
alter table public.payments enable row level security;

-- raw webhook log (idempotent by provider event id)
create table public.payment_events (
  id bigint generated always as identity primary key,
  provider text not null default 'appypay',
  provider_event_id text not null,
  merchant_tx_id text,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  error text,
  unique (provider, provider_event_id)
);
alter table public.payment_events enable row level security; -- service role only

-- ---------- payouts ----------
create table public.payouts (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.sellers(id) on delete restrict,
  amount_kz numeric(14,2) not null check (amount_kz > 0),
  status text not null default 'pending' check (status in ('pending','paid','failed','cancelled')),
  iban text not null,
  account_holder text,
  bank_name text,
  bank_reference text,
  created_by uuid references auth.users(id) on delete set null,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_payouts_updated before update on public.payouts for each row execute function public.set_updated_at();
create index payouts_seller_idx on public.payouts(seller_id, created_at desc);
create index payouts_created_by_idx on public.payouts(created_by);
alter table public.order_sellers add constraint order_sellers_payout_fk foreign key (payout_id) references public.payouts(id) on delete set null;
create index order_sellers_payout_idx on public.order_sellers(payout_id);
alter table public.payouts enable row level security;

-- ---------- ledger (append-only) ----------
create table public.ledger_entries (
  id bigint generated always as identity primary key,
  order_id uuid references public.orders(id) on delete restrict,
  seller_id uuid references public.sellers(id) on delete restrict,
  payout_id uuid references public.payouts(id) on delete restrict,
  account text not null check (account in ('cash_in','ei_commission','ei_shipping','seller_payable','payout','refund')),
  amount_kz numeric(14,2) not null,
  created_at timestamptz not null default now()
);
create index ledger_order_idx on public.ledger_entries(order_id);
create index ledger_seller_idx on public.ledger_entries(seller_id, created_at desc);
create index ledger_payout_idx on public.ledger_entries(payout_id);
alter table public.ledger_entries enable row level security;

-- ---------- RLS ----------
-- helpers (definer) avoid recursive policies between orders and order_sellers
create or replace function private.is_order_buyer(p_order uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.orders o where o.id = p_order and o.buyer_id = (select auth.uid()));
$$;
create or replace function private.is_order_store(p_order uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.order_sellers os join public.sellers s on s.id = os.seller_id
                  where os.order_id = p_order and os.status <> 'pending_payment' and s.user_id = (select auth.uid()));
$$;
revoke execute on function private.is_order_buyer(uuid) from public;
revoke execute on function private.is_order_store(uuid) from public;
grant execute on function private.is_order_buyer(uuid) to authenticated;
grant execute on function private.is_order_store(uuid) to authenticated;

drop policy "orders buyer read" on public.orders;
create policy "orders read" on public.orders for select to authenticated
  using (buyer_id = (select auth.uid()) or private.is_admin() or private.is_order_store(id));
drop policy "order_items read" on public.order_items;
create policy "order_items read" on public.order_items for select to authenticated
  using (private.is_seller_owner(seller_id) or private.is_admin() or private.is_order_buyer(order_id));
create policy "order_sellers read" on public.order_sellers for select to authenticated
  using (private.is_seller_owner(seller_id) or private.is_admin() or private.is_order_buyer(order_id));
create policy "payments read" on public.payments for select to authenticated
  using (private.is_admin() or private.is_order_buyer(order_id));
create policy "payouts read" on public.payouts for select to authenticated
  using (private.is_seller_owner(seller_id) or private.is_admin());
create policy "ledger read" on public.ledger_entries for select to authenticated
  using (private.is_admin() or (seller_id is not null and private.is_seller_owner(seller_id)));
-- All writes go through the functions below (definer) or the service role.

-- =====================================================================
-- Functions. User-callable logic lives in schema private (security definer);
-- public wrappers are security invoker so they can be called over the API.
-- =====================================================================

-- Create an order from the caller's cart. Prices, stock, shipping and commission are computed here.
create or replace function private.create_order(p_shipping text, p_payment text, p_address jsonb, p_phone text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  s public.platform_settings;
  v_order uuid;
  v_sub numeric(14,2);
  v_bulky boolean;
  v_sellers int;
  v_ship numeric(14,2);
  v_bad text;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if p_shipping not in ('moto','car','pickup') then raise exception 'invalid_shipping'; end if;
  if p_payment not in ('gpo','reference') then raise exception 'invalid_payment_method'; end if;
  if p_payment = 'gpo' and (p_phone is null or p_phone !~ '^9[0-9]{8}$') then raise exception 'invalid_phone'; end if;
  if p_shipping <> 'pickup' and (
       coalesce(p_address->>'province','') = '' or coalesce(p_address->>'municipality','') = ''
       or coalesce(p_address->>'street','') = '' or coalesce(p_address->>'recipient','') = '') then
    raise exception 'address_incomplete';
  end if;

  select * into s from public.platform_settings where id = 1;

  -- lock the products in the cart
  perform 1 from public.products p join public.cart_items c on c.product_id = p.id
    where c.user_id = v_uid for update of p;

  select coalesce(sum(c.qty * p.price_kz), 0), coalesce(bool_or(p.bulky), false), count(distinct p.seller_id)
    into v_sub, v_bulky, v_sellers
    from public.cart_items c join public.products p on p.id = c.product_id where c.user_id = v_uid;
  if v_sellers = 0 then raise exception 'cart_empty'; end if;

  select p.title_pt into v_bad from public.cart_items c
    join public.products p on p.id = c.product_id join public.sellers sl on sl.id = p.seller_id
    where c.user_id = v_uid and (p.status <> 'active' or sl.status <> 'active' or p.stock < c.qty) limit 1;
  if v_bad is not null then raise exception 'item_unavailable: %', v_bad; end if;

  if v_bulky and p_shipping = 'moto' then raise exception 'bulky_requires_car'; end if;
  if p_shipping = 'pickup' and v_sellers > 1 then raise exception 'pickup_single_store_only'; end if;

  v_ship := case when p_shipping = 'pickup' or v_sub >= s.free_shipping_from_kz then 0
                 when p_shipping = 'car' then s.ship_car_kz else s.ship_moto_kz end;

  insert into public.orders (buyer_id, status, payment_method, subtotal_kz, shipping_kz, total_kz, shipping_method, shipping_address, buyer_phone, expires_at)
  values (v_uid, 'pending_payment', p_payment, v_sub, v_ship, v_sub + v_ship, p_shipping, coalesce(p_address, '{}'::jsonb),
          case when p_phone is null then null else '+244' || p_phone end, now() + make_interval(mins => s.payment_ttl_minutes))
  returning id into v_order;

  insert into public.order_items (order_id, product_id, seller_id, qty, unit_price_kz)
  select v_order, p.id, p.seller_id, c.qty, p.price_kz
    from public.cart_items c join public.products p on p.id = c.product_id where c.user_id = v_uid;

  insert into public.order_sellers (order_id, seller_id, subtotal_kz, commission_rate, commission_kz, net_kz)
  select v_order, x.seller_id, x.sub, x.rate, round(x.sub * x.rate, 2), x.sub - round(x.sub * x.rate, 2)
    from (select oi.seller_id, sum(oi.qty * oi.unit_price_kz) sub, coalesce(sl.commission_rate, s.commission_rate) rate
            from public.order_items oi join public.sellers sl on sl.id = oi.seller_id
           where oi.order_id = v_order group by oi.seller_id, sl.commission_rate) x;

  update public.orders o set commission_kz = (select sum(commission_kz) from public.order_sellers where order_id = v_order) where o.id = v_order;

  -- reserve stock
  update public.products p set stock = p.stock - c.qty
    from public.cart_items c where c.user_id = v_uid and c.product_id = p.id;
  delete from public.cart_items where user_id = v_uid;

  return v_order;
end; $$;

-- Payment confirmed by the gateway (called from the webhook with the service role).
create or replace function public.payment_succeeded(p_merchant_tx_id text, p_amount_kz numeric, p_provider_charge_id text, p_raw jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare
  pay public.payments;
  ord public.orders;
begin
  select * into pay from public.payments where merchant_tx_id = p_merchant_tx_id for update;
  if not found then return 'unknown_payment'; end if;
  if pay.status = 'success' then return 'already_processed'; end if;

  select * into ord from public.orders where id = pay.order_id for update;
  if p_amount_kz is distinct from ord.total_kz then
    update public.payments set status = 'amount_mismatch', raw = p_raw, provider_charge_id = coalesce(p_provider_charge_id, provider_charge_id) where id = pay.id;
    return 'amount_mismatch';
  end if;
  if ord.status <> 'pending_payment' then
    -- paid after expiry/cancel: record it, needs manual refund or reactivation
    update public.payments set status = 'success', paid_at = now(), raw = p_raw, provider_charge_id = coalesce(p_provider_charge_id, provider_charge_id) where id = pay.id;
    return 'paid_but_order_' || ord.status;
  end if;

  update public.payments set status = 'success', paid_at = now(), raw = p_raw, provider_charge_id = coalesce(p_provider_charge_id, provider_charge_id) where id = pay.id;
  update public.payments set status = 'expired' where order_id = ord.id and id <> pay.id and status = 'pending';
  update public.orders set status = 'paid', paid_at = now() where id = ord.id;
  update public.order_sellers set status = 'paid' where order_id = ord.id;
  update public.products p set sold_count = p.sold_count + oi.qty from public.order_items oi where oi.order_id = ord.id and oi.product_id = p.id;

  insert into public.ledger_entries (order_id, seller_id, account, amount_kz) values (ord.id, null, 'cash_in', ord.total_kz);
  insert into public.ledger_entries (order_id, seller_id, account, amount_kz) values (ord.id, null, 'ei_shipping', ord.shipping_kz);
  insert into public.ledger_entries (order_id, seller_id, account, amount_kz)
    select ord.id, os.seller_id, 'ei_commission', os.commission_kz from public.order_sellers os where os.order_id = ord.id;
  insert into public.ledger_entries (order_id, seller_id, account, amount_kz)
    select ord.id, os.seller_id, 'seller_payable', os.net_kz from public.order_sellers os where os.order_id = ord.id;
  return 'ok';
end; $$;

create or replace function public.payment_failed(p_merchant_tx_id text, p_status text, p_reason text, p_raw jsonb)
returns text language plpgsql security definer set search_path = '' as $$
begin
  if p_status not in ('failed','expired') then raise exception 'invalid_status'; end if;
  update public.payments set status = p_status, failure_reason = p_reason, raw = p_raw
   where merchant_tx_id = p_merchant_tx_id and status = 'pending';
  return case when found then 'ok' else 'ignored' end;
end; $$;

-- Release stock of unpaid orders past their deadline (pg_cron).
create or replace function public.expire_unpaid_orders() returns int
language plpgsql security definer set search_path = '' as $$
declare n int;
begin
  with exp as (
    update public.orders set status = 'expired'
     where status = 'pending_payment' and expires_at < now() returning id
  ), rel as (
    update public.products p set stock = p.stock + x.qty
      from (select oi.product_id, sum(oi.qty) qty from public.order_items oi join exp on exp.id = oi.order_id group by oi.product_id) x
     where p.id = x.product_id returning 1
  ), sub as (
    update public.order_sellers os set status = 'cancelled' from exp where os.order_id = exp.id returning 1
  ), pay as (
    update public.payments py set status = 'expired' from exp where py.order_id = exp.id and py.status = 'pending' returning 1
  )
  select count(*) into n from exp;
  return n;
end; $$;

-- Store marks its sub-order as ready for collection.
create or replace function private.seller_mark_ready(p_order_seller uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.order_sellers set status = 'ready', ready_at = now()
   where id = p_order_seller and status = 'paid' and private.is_seller_owner(seller_id);
  if not found then raise exception 'not_allowed' using errcode = '42501'; end if;
end; $$;

-- Ei operations (admin): courier collected / delivered.
create or replace function private.admin_set_suborder_status(p_order_seller uuid, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_order uuid;
begin
  if not private.is_admin() then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_status = 'collected' then
    update public.order_sellers set status = 'collected', collected_at = now()
     where id = p_order_seller and status in ('paid','ready') returning order_id into v_order;
  elsif p_status = 'delivered' then
    update public.order_sellers set status = 'delivered', delivered_at = now(), collected_at = coalesce(collected_at, now())
     where id = p_order_seller and status in ('paid','ready','collected') returning order_id into v_order;
  else
    raise exception 'invalid_status';
  end if;
  if v_order is null then raise exception 'invalid_transition'; end if;
  update public.orders o set status = 'delivered'
   where o.id = v_order and o.status = 'paid'
     and not exists (select 1 from public.order_sellers os where os.order_id = v_order and os.status <> 'delivered');
end; $$;

-- Admin groups everything payable per store into payouts (IBAN snapshot).
create or replace function private.admin_create_payouts() returns int
language plpgsql security definer set search_path = '' as $$
declare r record; v_payout uuid; n int := 0;
begin
  if not private.is_admin() then raise exception 'not_allowed' using errcode = '42501'; end if;
  for r in
    select os.seller_id, sum(os.net_kz) amount, sp.iban, sp.account_holder, sp.bank_name
      from public.order_sellers os join public.seller_private sp on sp.seller_id = os.seller_id
     where os.payout_id is null and os.status in ('collected','delivered') and os.net_kz > 0
     group by os.seller_id, sp.iban, sp.account_holder, sp.bank_name
  loop
    if r.iban is null then continue; end if;
    insert into public.payouts (seller_id, amount_kz, iban, account_holder, bank_name, created_by)
    values (r.seller_id, r.amount, r.iban, r.account_holder, r.bank_name, (select auth.uid())) returning id into v_payout;
    update public.order_sellers set payout_id = v_payout
     where seller_id = r.seller_id and payout_id is null and status in ('collected','delivered') and net_kz > 0;
    n := n + 1;
  end loop;
  return n;
end; $$;

create or replace function private.admin_mark_payout_paid(p_payout uuid, p_bank_reference text) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.payouts;
begin
  if not private.is_admin() then raise exception 'not_allowed' using errcode = '42501'; end if;
  if coalesce(p_bank_reference, '') = '' then raise exception 'bank_reference_required'; end if;
  update public.payouts set status = 'paid', paid_at = now(), bank_reference = p_bank_reference
   where id = p_payout and status = 'pending' returning * into v;
  if not found then raise exception 'invalid_transition'; end if;
  insert into public.ledger_entries (seller_id, payout_id, account, amount_kz) values (v.seller_id, v.id, 'payout', -v.amount_kz);
end; $$;

-- grants: private functions only for authenticated (checked inside), service functions only for service_role
revoke execute on function private.create_order(text, text, jsonb, text) from public;
revoke execute on function private.seller_mark_ready(uuid) from public;
revoke execute on function private.admin_set_suborder_status(uuid, text) from public;
revoke execute on function private.admin_create_payouts() from public;
revoke execute on function private.admin_mark_payout_paid(uuid, text) from public;
grant execute on function private.create_order(text, text, jsonb, text) to authenticated;
grant execute on function private.seller_mark_ready(uuid) to authenticated;
grant execute on function private.admin_set_suborder_status(uuid, text) to authenticated;
grant execute on function private.admin_create_payouts() to authenticated;
grant execute on function private.admin_mark_payout_paid(uuid, text) to authenticated;

revoke execute on function public.payment_succeeded(text, numeric, text, jsonb) from public, anon, authenticated;
revoke execute on function public.payment_failed(text, text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.expire_unpaid_orders() from public, anon, authenticated;
grant execute on function public.payment_succeeded(text, numeric, text, jsonb) to service_role;
grant execute on function public.payment_failed(text, text, text, jsonb) to service_role;
grant execute on function public.expire_unpaid_orders() to service_role;

-- public API wrappers (security invoker)
create or replace function public.create_order(p_shipping text, p_payment text, p_address jsonb default '{}'::jsonb, p_phone text default null)
returns uuid language sql security invoker set search_path = '' as $$ select private.create_order(p_shipping, p_payment, p_address, p_phone) $$;
create or replace function public.seller_mark_ready(p_order_seller uuid)
returns void language sql security invoker set search_path = '' as $$ select private.seller_mark_ready(p_order_seller) $$;
create or replace function public.admin_set_suborder_status(p_order_seller uuid, p_status text)
returns void language sql security invoker set search_path = '' as $$ select private.admin_set_suborder_status(p_order_seller, p_status) $$;
create or replace function public.admin_create_payouts()
returns int language sql security invoker set search_path = '' as $$ select private.admin_create_payouts() $$;
create or replace function public.admin_mark_payout_paid(p_payout uuid, p_bank_reference text)
returns void language sql security invoker set search_path = '' as $$ select private.admin_mark_payout_paid(p_payout, p_bank_reference) $$;
revoke execute on function public.create_order(text, text, jsonb, text) from public, anon;
revoke execute on function public.seller_mark_ready(uuid) from public, anon;
revoke execute on function public.admin_set_suborder_status(uuid, text) from public, anon;
revoke execute on function public.admin_create_payouts() from public, anon;
revoke execute on function public.admin_mark_payout_paid(uuid, text) from public, anon;
grant execute on function public.create_order(text, text, jsonb, text) to authenticated;
grant execute on function public.seller_mark_ready(uuid) to authenticated;
grant execute on function public.admin_set_suborder_status(uuid, text) to authenticated;
grant execute on function public.admin_create_payouts() to authenticated;
grant execute on function public.admin_mark_payout_paid(uuid, text) to authenticated;

-- expire unpaid orders every 10 minutes
create extension if not exists pg_cron;
select cron.schedule('ei-expire-unpaid-orders', '*/10 * * * *', $$select public.expire_unpaid_orders()$$);
