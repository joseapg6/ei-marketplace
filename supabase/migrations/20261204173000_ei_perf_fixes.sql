-- Performance advisor fixes.
create index if not exists categories_parent_idx on public.categories(parent_id);
drop policy "images owner write" on public.product_images;
create policy "images owner insert" on public.product_images for insert to authenticated
  with check (exists (select 1 from public.products p where p.id = product_id and private.is_seller_owner(p.seller_id)));
create policy "images owner update" on public.product_images for update to authenticated
  using (exists (select 1 from public.products p where p.id = product_id and private.is_seller_owner(p.seller_id)))
  with check (exists (select 1 from public.products p where p.id = product_id and private.is_seller_owner(p.seller_id)));
create policy "images owner delete" on public.product_images for delete to authenticated
  using (exists (select 1 from public.products p where p.id = product_id and private.is_seller_owner(p.seller_id)));
