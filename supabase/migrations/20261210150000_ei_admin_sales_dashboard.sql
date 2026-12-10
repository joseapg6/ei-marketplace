-- Real-time sales dashboard for the finance team (admin-gated aggregates).
create or replace function private.sales_dashboard()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare today date := (now() at time zone 'Africa/Luanda')::date; res jsonb;
begin
  if not private.is_admin() then raise exception 'not_allowed'; end if;
  select jsonb_build_object(
    'generated_at', now(),
    'today', (select jsonb_build_object('orders', count(*), 'gmv', coalesce(sum(total_kz),0), 'ei_revenue', coalesce(sum(commission_kz + shipping_kz),0))
      from public.orders where status in ('paid','delivered') and paid_at is not null and (paid_at at time zone 'Africa/Luanda')::date = today),
    'pending', (select jsonb_build_object('orders', count(*), 'value', coalesce(sum(total_kz),0)) from public.orders where status='pending_payment'),
    'to_deliver', (select count(*) from public.order_sellers where status in ('paid','ready','collected')),
    'gmv_30d', (select coalesce(sum(total_kz),0) from public.orders where status in ('paid','delivered') and paid_at > now() - interval '30 days'),
    'ei_revenue_30d', (select coalesce(sum(commission_kz + shipping_kz),0) from public.orders where status in ('paid','delivered') and paid_at > now() - interval '30 days'),
    'payouts_open', ((select coalesce(sum(amount_kz),0) from public.payouts where status='pending') + (select coalesce(sum(net_kz),0) from public.order_sellers where status='delivered' and payout_id is null)),
    'by_status', (select coalesce(jsonb_object_agg(status, n),'{}'::jsonb) from (select status, count(*) n from public.orders group by status) s),
    'series_14d', (select coalesce(jsonb_agg(jsonb_build_object('day', d::date, 'gmv', gmv, 'orders', orders) order by d),'[]'::jsonb)
      from (select g.d, coalesce(sum(o.total_kz),0) gmv, count(o.id) orders
        from generate_series(today - interval '13 days', today, interval '1 day') g(d)
        left join public.orders o on o.status in ('paid','delivered') and o.paid_at is not null and (o.paid_at at time zone 'Africa/Luanda')::date = g.d::date
        group by g.d) x),
    'top_sellers', (select coalesce(jsonb_agg(t),'[]'::jsonb) from (
        select s.store_name, count(*) orders, coalesce(sum(os.subtotal_kz),0) gmv
        from public.order_sellers os join public.sellers s on s.id=os.seller_id
        where os.status in ('paid','ready','collected','delivered') group by s.store_name order by gmv desc limit 5) t)
  ) into res;
  return res;
end $$;

create or replace function public.admin_sales_dashboard()
returns jsonb language sql security invoker set search_path = '' as $$ select private.sales_dashboard(); $$;
grant execute on function public.admin_sales_dashboard() to authenticated;

create or replace function private.recent_orders(p_limit int)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not_allowed'; end if;
  return (select coalesce(jsonb_agg(r order by r.created_at desc),'[]'::jsonb) from (
    select o.number, o.status, o.total_kz, o.created_at, o.paid_at,
      (select string_agg(distinct s.store_name, ', ') from public.order_sellers os join public.sellers s on s.id=os.seller_id where os.order_id=o.id) as stores
    from public.orders o order by o.created_at desc limit greatest(1, least(p_limit, 50))) r);
end $$;

create or replace function public.admin_recent_orders(p_limit int default 12)
returns jsonb language sql security invoker set search_path = '' as $$ select private.recent_orders(p_limit); $$;
grant execute on function public.admin_recent_orders(int) to authenticated;

-- Live updates on the dashboard.
do $$ begin
  begin alter publication supabase_realtime add table public.orders; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.order_sellers; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.payments; exception when duplicate_object then null; end;
end $$;
