-- Ei marketplace — core schema (PT/ZH, AOA)
create extension if not exists pg_trgm with schema extensions;

-- ---------- helpers ----------
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end; $$;

-- ---------- profiles ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  locale text not null default 'pt' check (locale in ('pt','zh')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_profiles_updated before update on public.profiles for each row execute function public.set_updated_at();

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, phone, locale)
  values (new.id, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'phone',
          coalesce(nullif(new.raw_user_meta_data->>'locale',''), 'pt'))
  on conflict (id) do nothing;
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- sellers (public fields) + private data ----------
create table public.sellers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  kind text not null check (kind in ('individual','company')),
  store_name text not null check (char_length(store_name) between 2 and 80),
  province text not null,
  municipality text,
  status text not null default 'pending' check (status in ('pending','active','suspended')),
  verified boolean not null default false,
  rating numeric(2,1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_sellers_updated before update on public.sellers for each row execute function public.set_updated_at();

create table public.seller_private (
  seller_id uuid primary key references public.sellers(id) on delete cascade,
  nif text,
  phone text,
  email text,
  address text,
  landmark text,
  bank_name text,
  iban text check (iban is null or iban ~ '^AO[0-9]{2}[0-9 ]{21,30}$'),
  account_holder text,
  updated_at timestamptz not null default now()
);
create trigger trg_seller_private_updated before update on public.seller_private for each row execute function public.set_updated_at();

-- ---------- categories ----------
create table public.categories (
  id bigint generated always as identity primary key,
  slug text not null unique,
  name_pt text not null,
  name_zh text not null,
  parent_id bigint references public.categories(id) on delete set null,
  position int not null default 0
);

-- ---------- products ----------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null references public.sellers(id) on delete cascade,
  category_id bigint references public.categories(id) on delete set null,
  title_pt text not null check (char_length(title_pt) between 5 and 160),
  title_zh text,
  description_pt text,
  description_zh text,
  brand text,
  model text,
  color text,
  condition text not null default 'new' check (condition in ('new','used')),
  price_kz numeric(14,2) not null check (price_kz >= 0),
  old_price_kz numeric(14,2) check (old_price_kz is null or old_price_kz >= price_kz),
  stock int not null default 0 check (stock >= 0),
  sku text,
  listing_type text not null default 'classic' check (listing_type in ('classic','premium')),
  shipping_mode text not null default 'ei' check (shipping_mode in ('ei','arrange')),
  free_shipping boolean not null default false,
  status text not null default 'draft' check (status in ('draft','active','paused')),
  visits int not null default 0,
  sold_count int not null default 0,
  rating numeric(2,1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_products_updated before update on public.products for each row execute function public.set_updated_at();
create index products_seller_idx on public.products(seller_id);
create index products_category_idx on public.products(category_id);
create index products_status_created_idx on public.products(status, created_at desc);
create index products_title_pt_trgm on public.products using gin (title_pt extensions.gin_trgm_ops);
create index products_title_zh_trgm on public.products using gin (title_zh extensions.gin_trgm_ops);

create table public.product_images (
  id bigint generated always as identity primary key,
  product_id uuid not null references public.products(id) on delete cascade,
  storage_path text not null,
  position int not null default 0
);
create index product_images_product_idx on public.product_images(product_id, position);

-- ---------- carts ----------
create table public.cart_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  qty int not null default 1 check (qty between 1 and 99),
  added_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index cart_items_product_idx on public.cart_items(product_id);

-- ---------- orders ----------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references auth.users(id) on delete restrict,
  status text not null default 'pending_payment' check (status in ('pending_payment','paid','shipped','delivered','cancelled','refunded')),
  payment_method text not null check (payment_method in ('multicaixa','transfer','reference')),
  total_kz numeric(14,2) not null check (total_kz >= 0),
  shipping_address jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_orders_updated before update on public.orders for each row execute function public.set_updated_at();
create index orders_buyer_idx on public.orders(buyer_id, created_at desc);

create table public.order_items (
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  seller_id uuid not null references public.sellers(id) on delete restrict,
  qty int not null check (qty > 0),
  unit_price_kz numeric(14,2) not null check (unit_price_kz >= 0),
  primary key (order_id, product_id)
);
create index order_items_seller_idx on public.order_items(seller_id);
create index order_items_product_idx on public.order_items(product_id);

-- ---------- questions ----------
create table public.questions (
  id bigint generated always as identity primary key,
  product_id uuid not null references public.products(id) on delete cascade,
  asker_id uuid not null references auth.users(id) on delete cascade,
  question text not null check (char_length(question) between 3 and 500),
  answer text,
  answered_at timestamptz,
  created_at timestamptz not null default now()
);
create index questions_product_idx on public.questions(product_id, created_at desc);
create index questions_asker_idx on public.questions(asker_id);

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.sellers enable row level security;
alter table public.seller_private enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.product_images enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.questions enable row level security;

-- helper: is current user the owner of a seller
create or replace function public.is_seller_owner(p_seller uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.sellers s where s.id = p_seller and s.user_id = (select auth.uid()));
$$;

create policy "profiles self read" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "profiles self update" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "sellers public read" on public.sellers for select to anon, authenticated using (status <> 'suspended' or user_id = (select auth.uid()));
create policy "sellers self insert" on public.sellers for insert to authenticated with check (user_id = (select auth.uid()) and status = 'pending' and verified = false);
create policy "sellers self update" on public.sellers for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "seller_private owner all" on public.seller_private for all to authenticated
  using (public.is_seller_owner(seller_id)) with check (public.is_seller_owner(seller_id));

create policy "categories public read" on public.categories for select to anon, authenticated using (true);

create policy "products public read" on public.products for select to anon, authenticated
  using (status = 'active' or public.is_seller_owner(seller_id));
create policy "products owner insert" on public.products for insert to authenticated with check (public.is_seller_owner(seller_id));
create policy "products owner update" on public.products for update to authenticated using (public.is_seller_owner(seller_id)) with check (public.is_seller_owner(seller_id));
create policy "products owner delete" on public.products for delete to authenticated using (public.is_seller_owner(seller_id));

create policy "images public read" on public.product_images for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and (p.status = 'active' or public.is_seller_owner(p.seller_id))));
create policy "images owner write" on public.product_images for all to authenticated
  using (exists (select 1 from public.products p where p.id = product_id and public.is_seller_owner(p.seller_id)))
  with check (exists (select 1 from public.products p where p.id = product_id and public.is_seller_owner(p.seller_id)));

create policy "cart self all" on public.cart_items for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "orders buyer read" on public.orders for select to authenticated using (buyer_id = (select auth.uid()));
create policy "order_items read" on public.order_items for select to authenticated
  using (public.is_seller_owner(seller_id) or exists (select 1 from public.orders o where o.id = order_id and o.buyer_id = (select auth.uid())));
-- orders are created server-side (service role / RPC) to validate stock and prices.

create policy "questions public read" on public.questions for select to anon, authenticated using (true);
create policy "questions ask" on public.questions for insert to authenticated with check (asker_id = (select auth.uid()) and answer is null);
create policy "questions seller answer" on public.questions for update to authenticated
  using (exists (select 1 from public.products p where p.id = product_id and public.is_seller_owner(p.seller_id)));

-- ---------- storage: product images ----------
insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true) on conflict (id) do nothing;
create policy "product images owner upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "product images owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------- seed categories ----------
insert into public.categories (slug, name_pt, name_zh, position) values
 ('celulares','Celulares e telefones','手机与电话',1),('informatica','Informática','电脑',2),('eletrodomesticos','Eletrodomésticos','家用电器',3),
 ('casa','Casa e decoração','家居装饰',4),('moda','Calçados, roupas e bolsas','鞋服箱包',5),('esportes','Esportes e fitness','运动健身',6),
 ('ferramentas','Ferramentas','工具',7),('beleza','Beleza e cuidado pessoal','美妆个护',8),('games','Games','游戏',9),
 ('bebes','Bebês','母婴',10),('pet','Pet shop','宠物',11),('audio','Áudio e fones','音频与耳机',12);
