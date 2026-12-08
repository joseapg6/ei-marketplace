-- Marketplace features: favourites, reviews, notifications, saved addresses, order cancellation.

-- ---------- favourites ----------
create table public.favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index favorites_product_idx on public.favorites(product_id);
alter table public.favorites enable row level security;
create policy "favorites own" on public.favorites for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------- saved addresses ----------
create table public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text check (char_length(label) <= 40),
  province text not null check (char_length(province) between 2 and 60),
  municipality text not null check (char_length(municipality) between 2 and 80),
  street text not null check (char_length(street) between 3 and 200),
  landmark text check (char_length(landmark) <= 200),
  recipient text not null check (char_length(recipient) between 2 and 120),
  phone text check (phone is null or phone ~ '^9[0-9]{8}$'),
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index addresses_user_idx on public.addresses(user_id);
create unique index addresses_one_default on public.addresses(user_id) where is_default;
alter table public.addresses enable row level security;
create policy "addresses own" on public.addresses for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------- reviews (only after the store's part of the order is delivered) ----------
alter table public.products add column review_count int not null default 0;
alter table public.sellers add column review_count int not null default 0;

create table public.reviews (
  id bigint generated always as identity primary key,
  order_id uuid not null,
  product_id uuid not null references public.products(id) on delete cascade,
  seller_id uuid not null references public.sellers(id) on delete cascade,
  buyer_id uuid not null references auth.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 1000),
  created_at timestamptz not null default now(),
  unique (order_id, product_id),
  foreign key (order_id, product_id) references public.order_items(order_id, product_id) on delete cascade
);
create index reviews_product_idx on public.reviews(product_id, created_at desc);
create index reviews_seller_idx on public.reviews(seller_id);
create index reviews_buyer_idx on public.reviews(buyer_id);
alter table public.reviews enable row level security;

create or replace function private.can_review(p_order uuid, p_product uuid, p_seller uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.order_items oi
      join public.orders o on o.id = oi.order_id
      join public.order_sellers os on os.order_id = oi.order_id and os.seller_id = oi.seller_id
     where oi.order_id = p_order and oi.product_id = p_product and oi.seller_id = p_seller
       and o.buyer_id = (select auth.uid()) and os.status = 'delivered'
  );
$$;
revoke execute on function private.can_review(uuid, uuid, uuid) from public;
grant execute on function private.can_review(uuid, uuid, uuid) to authenticated;

create policy "reviews public read" on public.reviews for select to anon, authenticated using (true);
create policy "reviews buyer insert" on public.reviews for insert to authenticated
  with check (buyer_id = (select auth.uid()) and private.can_review(order_id, product_id, seller_id));

create or replace function private.refresh_ratings() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.products p set rating = r.avg, review_count = r.cnt
    from (select round(avg(rating)::numeric, 1) avg, count(*) cnt from public.reviews where product_id = new.product_id) r
   where p.id = new.product_id;
  update public.sellers s set rating = r.avg, review_count = r.cnt
    from (select round(avg(rating)::numeric, 1) avg, count(*) cnt from public.reviews where seller_id = new.seller_id) r
   where s.id = new.seller_id;
  return new;
end; $$;
create trigger trg_reviews_rating after insert on public.reviews for each row execute function private.refresh_ratings();

-- ---------- notifications ----------
create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  title_pt text not null,
  title_zh text not null,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications(user_id, created_at desc);
alter table public.notifications enable row level security;
create policy "notifications own read" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "notifications own mark read" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create or replace function private.notify(p_user uuid, p_kind text, p_pt text, p_zh text, p_link text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, kind, title_pt, title_zh, link) select p_user, p_kind, p_pt, p_zh, p_link where p_user is not null;
$$;
revoke execute on function private.notify(uuid, text, text, text, text) from public;

-- order paid / cancelled / expired → buyer; paid → each store
create or replace function private.on_order_status() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if new.status = old.status then return new; end if;
  if new.status = 'paid' then
    perform private.notify(new.buyer_id, 'order_paid', 'Pagamento confirmado: pedido ' || new.number, '付款成功：订单 ' || new.number, '/pedidos/' || new.id);
    for r in select s.user_id from public.order_sellers os join public.sellers s on s.id = os.seller_id where os.order_id = new.id loop
      perform private.notify(r.user_id, 'new_sale', 'Nova venda paga: ' || new.number || '. Prepare o pedido.', '新的已付款订单：' || new.number || '，请备货。', '/vender/vendas');
    end loop;
  elsif new.status in ('expired', 'cancelled') then
    perform private.notify(new.buyer_id, 'order_' || new.status, 'Pedido ' || new.number || (case when new.status = 'expired' then ' expirou sem pagamento.' else ' foi cancelado.' end),
                           '订单 ' || new.number || (case when new.status = 'expired' then ' 未付款已过期。' else ' 已取消。' end), '/pedidos/' || new.id);
  end if;
  return new;
end; $$;
create trigger trg_orders_notify after update of status on public.orders for each row execute function private.on_order_status();

-- store sub-order collected / delivered → buyer
create or replace function private.on_suborder_status() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  if new.status = old.status or new.status not in ('collected', 'delivered') then return new; end if;
  select * into o from public.orders where id = new.order_id;
  if new.status = 'collected' then
    perform private.notify(o.buyer_id, 'order_on_way', 'O seu pedido ' || o.number || ' está a caminho.', '您的订单 ' || o.number || ' 正在配送。', '/pedidos/' || o.id);
  else
    perform private.notify(o.buyer_id, 'order_delivered', 'Pedido ' || o.number || ' entregue. Avalie a sua compra!', '订单 ' || o.number || ' 已送达，欢迎评价！', '/pedidos/' || o.id);
  end if;
  return new;
end; $$;
create trigger trg_order_sellers_notify after update of status on public.order_sellers for each row execute function private.on_suborder_status();

-- store approved / rejected → owner
create or replace function private.on_seller_review() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = old.status then return new; end if;
  if new.status = 'active' then
    perform private.notify(new.user_id, 'store_approved', 'A sua loja foi aprovada. Já pode publicar anúncios.', '您的店铺已通过审核，可以发布商品了。', '/vender/anuncios');
  elsif new.status = 'rejected' then
    perform private.notify(new.user_id, 'store_rejected', 'O cadastro da loja precisa de correções: ' || coalesce(new.review_notes, ''), '店铺资料需要修改：' || coalesce(new.review_notes, ''), '/vender/documentos');
  end if;
  return new;
end; $$;
create trigger trg_sellers_notify after update of status on public.sellers for each row execute function private.on_seller_review();

-- new question → store; answer → asker
create or replace function private.on_question() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; v_title text;
begin
  select s.user_id, p.title_pt into v_owner, v_title from public.products p join public.sellers s on s.id = p.seller_id where p.id = new.product_id;
  if tg_op = 'INSERT' then
    perform private.notify(v_owner, 'question', 'Nova pergunta em "' || left(v_title, 60) || '"', '商品“' || left(v_title, 60) || '”有新提问', '/vender/perguntas');
  elsif new.answer is not null and old.answer is null then
    perform private.notify(new.asker_id, 'answer', 'A loja respondeu à sua pergunta sobre "' || left(v_title, 60) || '"', '店铺回答了您关于“' || left(v_title, 60) || '”的提问', '/produto/' || new.product_id);
  end if;
  return new;
end; $$;
create trigger trg_questions_notify after insert or update of answer on public.questions for each row execute function private.on_question();

-- payout paid → store
create or replace function private.on_payout() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid;
begin
  if new.status = 'paid' and old.status <> 'paid' then
    select user_id into v_owner from public.sellers where id = new.seller_id;
    perform private.notify(v_owner, 'payout_paid', 'Transferimos Kz ' || to_char(new.amount_kz, 'FM999G999G999') || ' para o seu IBAN.', '已向您的 IBAN 转账 Kz ' || to_char(new.amount_kz, 'FM999G999G999') || '。', '/vender/repasses');
  end if;
  return new;
end; $$;
create trigger trg_payouts_notify after update of status on public.payouts for each row execute function private.on_payout();

revoke execute on function private.refresh_ratings() from public;
revoke execute on function private.on_order_status() from public;
revoke execute on function private.on_suborder_status() from public;
revoke execute on function private.on_seller_review() from public;
revoke execute on function private.on_question() from public;
revoke execute on function private.on_payout() from public;

-- ---------- buyer cancels an unpaid order ----------
create or replace function private.cancel_order(p_order uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if not found or o.buyer_id is distinct from (select auth.uid()) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if o.status <> 'pending_payment' then raise exception 'not_cancellable'; end if;
  if exists (select 1 from public.payments where order_id = p_order and status = 'success') then raise exception 'already_paid'; end if;
  update public.orders set status = 'cancelled' where id = p_order;
  update public.order_sellers set status = 'cancelled' where order_id = p_order;
  update public.payments set status = 'expired', failure_reason = 'cancelled_by_buyer' where order_id = p_order and status = 'pending';
  update public.products p set stock = p.stock + x.qty
    from (select product_id, sum(qty) qty from public.order_items where order_id = p_order group by product_id) x
   where p.id = x.product_id;
end; $$;
revoke execute on function private.cancel_order(uuid) from public;
grant execute on function private.cancel_order(uuid) to authenticated;
create or replace function public.cancel_order(p_order uuid) returns void
language sql security invoker set search_path = '' as $$ select private.cancel_order(p_order) $$;
revoke execute on function public.cancel_order(uuid) from public, anon;
grant execute on function public.cancel_order(uuid) to authenticated;
