-- Ei CMS: home banners/promotions and site text overrides, managed by admins.

-- ---------- banners (home hero carousel) ----------
create table public.banners (
  id uuid primary key default gen_random_uuid(),
  position int not null default 0,
  active boolean not null default true,
  kind text not null default 'simple' check (kind in ('delivery', 'payment', 'sellers', 'promo', 'simple')),
  title_pt text not null check (char_length(title_pt) between 1 and 90),
  title_zh text not null default '' check (char_length(title_zh) <= 90),
  subtitle_pt text not null default '' check (char_length(subtitle_pt) <= 160),
  subtitle_zh text not null default '' check (char_length(subtitle_zh) <= 160),
  badge_pt text not null default '' check (char_length(badge_pt) <= 30),
  badge_zh text not null default '' check (char_length(badge_zh) <= 30),
  cta_pt text not null default '' check (char_length(cta_pt) <= 30),
  cta_zh text not null default '' check (char_length(cta_zh) <= 30),
  href text not null default '/busca' check (href ~ '^/[A-Za-z0-9/_?=&%.-]*$'),
  image_urls text[] not null default '{}' check (cardinality(image_urls) <= 3),
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);
create index banners_position_idx on public.banners (position);

-- Images: uploaded to the site-assets bucket of this project, or from the free-licence hosts already allowed for products.
create or replace function private.banner_images_ok(urls text[]) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(bool_and(
    u ~ '^https://ybtulzybsquqrhnkxcql\.supabase\.co/storage/v1/object/public/site-assets/'
    or u ~ '^https://(images\.unsplash\.com|images\.pexels\.com|upload\.wikimedia\.org)/'
  ), true) from unnest(urls) as u
$$;
alter table public.banners add constraint banners_images_allowed check (private.banner_images_ok(image_urls));

alter table public.banners enable row level security;
create policy "banners public read live" on public.banners for select to anon, authenticated
  using ((active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())) or private.is_admin());
create policy "banners admin write" on public.banners for all to authenticated
  using (private.is_admin()) with check (private.is_admin());

-- ---------- site texts (overrides of messages/*.json) ----------
create table public.site_texts (
  key text primary key check (key ~ '^[A-Za-z0-9]+(\.[A-Za-z0-9_]+)+$'),
  pt text check (pt is null or char_length(pt) <= 600),
  zh text check (zh is null or char_length(zh) <= 600),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null default auth.uid()
);
alter table public.site_texts enable row level security;
create policy "site texts public read" on public.site_texts for select to anon, authenticated using (true);
create policy "site texts admin write" on public.site_texts for all to authenticated
  using (private.is_admin()) with check (private.is_admin());

create or replace function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$ begin new.updated_at := now(); return new; end $$;
create trigger banners_touch before update on public.banners for each row execute function private.touch_updated_at();
create trigger site_texts_touch before update on public.site_texts for each row execute function private.touch_updated_at();

-- ---------- public bucket for banner images (admins upload) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-assets', 'site-assets', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create policy "site assets admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'site-assets' and private.is_admin());
create policy "site assets admin update" on storage.objects for update to authenticated
  using (bucket_id = 'site-assets' and private.is_admin());
create policy "site assets admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'site-assets' and private.is_admin());

-- ---------- initial slides (the approved storyboard) ----------
insert into public.banners (position, kind, badge_pt, badge_zh, title_pt, title_zh, subtitle_pt, subtitle_zh, cta_pt, cta_zh, href, image_urls) values
(1, 'delivery', 'Entrega em Luanda', '罗安达配送',
 'Compre hoje, receba em Luanda', '今天下单，罗安达送货上门',
 'Entrega de moto por Kz 7.000. Grátis em compras a partir de Kz 300.000.', '摩托配送 7,000 宽扎。满 300,000 宽扎免运费。',
 'Ver ofertas', '查看优惠', '/busca',
 array['https://images.unsplash.com/photo-1505740420928-5e560c06d30e', 'https://images.unsplash.com/photo-1600185365926-3a2ce3cdb9eb', 'https://images.unsplash.com/photo-1611186871348-b1ce696e52c9']),
(2, 'payment', 'Pagamento seguro', '安全支付',
 'Pague com Multicaixa Express', '使用 Multicaixa Express 付款',
 'Ou por referência de pagamento. A confirmação chega na hora.', '也可使用付款参考号。即时确认到账。',
 'Começar a comprar', '开始购物', '/busca', '{}'),
(3, 'sellers', 'Para lojistas', '商家入驻',
 'Venda no Ei sem mensalidade', '在 Ei 开店，无月费',
 'Cadastro grátis. Só paga comissão quando vende.', '免费注册。成交后才收佣金。',
 'Abrir a minha loja', '开设我的店铺', '/vender',
 array['https://images.unsplash.com/photo-1626806787461-102c1bfaaea1', 'https://images.unsplash.com/photo-1572981779307-38b8cabb2407', 'https://images.unsplash.com/photo-1620625515032-6ed0c1790c75']);
