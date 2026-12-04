-- Seller onboarding with NIF, Angolan data, document upload and manual approval.
-- Flow: draft -> pending_review (seller submits with required documents) -> active | rejected (admin) ; rejected -> pending_review.

-- ---------- admins ----------
create table public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
-- No policies: only service role / SQL editor manage admins.

create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins a where a.user_id = (select auth.uid()));
$$;
revoke execute on function private.is_admin() from public;
grant execute on function private.is_admin() to anon, authenticated;

create policy "admins read self" on public.admins for select to authenticated using (user_id = (select auth.uid()));

-- ---------- sellers: kinds, statuses, review fields ----------
alter table public.sellers drop constraint sellers_kind_check;
alter table public.sellers add constraint sellers_kind_check check (kind in ('individual','sole_trader','company'));
alter table public.sellers drop constraint sellers_status_check;
update public.sellers set status = 'draft' where status = 'pending';
alter table public.sellers add constraint sellers_status_check check (status in ('draft','pending_review','active','rejected','suspended'));
alter table public.sellers alter column status set default 'draft';
alter table public.sellers
  add column legal_name text,
  add column submitted_at timestamptz,
  add column reviewed_at timestamptz,
  add column reviewed_by uuid references auth.users(id) on delete set null,
  add column review_notes text;
create index sellers_status_idx on public.sellers(status);
create index sellers_reviewed_by_idx on public.sellers(reviewed_by);

-- ---------- seller_private: NIF required, legal representative ----------
alter table public.seller_private
  add column legal_rep_name text,
  add column legal_rep_bi text,
  add column commercial_registry_no text,
  add column business_activity text,
  add column municipality text;
-- NIF: angolan individuals use the BI number (9 digits + 2 letters + 3 digits); companies/foreigners get 10 digits.
alter table public.seller_private add constraint seller_private_nif_format
  check (nif is null or nif ~ '^([0-9]{9}[A-Z]{2}[0-9]{3}|[0-9]{10})$');
alter table public.seller_private add constraint seller_private_bi_format
  check (legal_rep_bi is null or legal_rep_bi ~ '^[0-9]{9}[A-Z]{2}[0-9]{3}$');

-- ---------- seller documents ----------
create table public.seller_documents (
  id bigint generated always as identity primary key,
  seller_id uuid not null references public.sellers(id) on delete cascade,
  doc_type text not null check (doc_type in ('bi','nif_proof','commercial_registry','commercial_license','statutes','iban_proof','other')),
  storage_path text not null,
  original_name text,
  status text not null default 'submitted' check (status in ('submitted','accepted','rejected')),
  uploaded_at timestamptz not null default now()
);
create index seller_documents_seller_idx on public.seller_documents(seller_id, doc_type);
alter table public.seller_documents enable row level security;

-- Required documents per kind (single source of truth, also used by the app).
create or replace function private.required_seller_docs(p_kind text) returns text[]
language sql immutable set search_path = '' as $$
  select case p_kind
    when 'company'     then array['nif_proof','commercial_registry','commercial_license','bi','iban_proof']
    when 'sole_trader' then array['bi','nif_proof','commercial_registry','iban_proof']
    else                    array['bi','nif_proof','iban_proof']
  end;
$$;
grant execute on function private.required_seller_docs(text) to anon, authenticated;

-- ---------- guard: what a seller may change on their own row ----------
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

  -- sellers can never change these directly
  new.verified := old.verified;
  new.rating := old.rating;
  new.reviewed_at := old.reviewed_at;
  new.reviewed_by := old.reviewed_by;
  new.review_notes := old.review_notes;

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
create trigger trg_sellers_guard before update on public.sellers for each row execute function private.guard_seller_update();

-- ---------- products: only approved sellers may publish ----------
create or replace function private.guard_product_publish() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'active' and (tg_op = 'INSERT' or old.status is distinct from 'active') then
    if not exists (select 1 from public.sellers s where s.id = new.seller_id and s.status = 'active') then
      raise exception 'seller_not_approved' using errcode = '42501';
    end if;
  end if;
  return new;
end; $$;
create trigger trg_products_publish_guard before insert or update on public.products for each row execute function private.guard_product_publish();

-- Public catalogue only shows products of approved sellers.
drop policy "products public read" on public.products;
create policy "products public read" on public.products for select to anon, authenticated
  using (
    (status = 'active' and exists (select 1 from public.sellers s where s.id = seller_id and s.status = 'active'))
    or private.is_seller_owner(seller_id)
    or private.is_admin()
  );

-- ---------- policies ----------
drop policy "sellers public read" on public.sellers;
create policy "sellers read" on public.sellers for select to anon, authenticated
  using (status = 'active' or user_id = (select auth.uid()) or private.is_admin());
drop policy "sellers self insert" on public.sellers;
create policy "sellers self insert" on public.sellers for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'draft' and verified = false);
drop policy "sellers self update" on public.sellers;
create policy "sellers update" on public.sellers for update to authenticated
  using (user_id = (select auth.uid()) or private.is_admin())
  with check (user_id = (select auth.uid()) or private.is_admin());

drop policy "seller_private owner all" on public.seller_private;
create policy "seller_private read" on public.seller_private for select to authenticated
  using (private.is_seller_owner(seller_id) or private.is_admin());
create policy "seller_private owner insert" on public.seller_private for insert to authenticated
  with check (private.is_seller_owner(seller_id));
create policy "seller_private owner update" on public.seller_private for update to authenticated
  using (private.is_seller_owner(seller_id) and exists (select 1 from public.sellers s where s.id = seller_id and s.status in ('draft','rejected')))
  with check (private.is_seller_owner(seller_id));

create policy "seller_documents read" on public.seller_documents for select to authenticated
  using (private.is_seller_owner(seller_id) or private.is_admin());
create policy "seller_documents owner insert" on public.seller_documents for insert to authenticated
  with check (private.is_seller_owner(seller_id) and exists (select 1 from public.sellers s where s.id = seller_id and s.status in ('draft','rejected')));
create policy "seller_documents owner delete" on public.seller_documents for delete to authenticated
  using (private.is_seller_owner(seller_id) and exists (select 1 from public.sellers s where s.id = seller_id and s.status in ('draft','rejected')));
create policy "seller_documents admin update" on public.seller_documents for update to authenticated
  using (private.is_admin()) with check (private.is_admin());

-- ---------- private storage for documents ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('seller-documents', 'seller-documents', false, 10485760, array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
create policy "seller docs owner upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'seller-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "seller docs owner or admin read" on storage.objects for select to authenticated
  using (bucket_id = 'seller-documents' and ((storage.foldername(name))[1] = (select auth.uid())::text or private.is_admin()));
create policy "seller docs owner delete" on storage.objects for delete to authenticated
  using (bucket_id = 'seller-documents' and (storage.foldername(name))[1] = (select auth.uid())::text);
