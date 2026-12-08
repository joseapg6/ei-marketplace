-- Visual search: one image embedding per product image (MobileCLIP-S0, 512 dims, L2-normalised).
-- Embeddings are computed in the browser (seller when listing, buyer when searching) and compared with cosine distance.
create extension if not exists vector with schema extensions;

alter table public.product_images
  add column embedding extensions.vector(512),
  add column embedding_model text;

create index product_images_embedding_idx on public.product_images
  using hnsw (embedding extensions.vector_cosine_ops) where embedding is not null;

-- Search: nearest images among active products, best image per product.
create or replace function public.search_products_by_image(p_embedding extensions.vector(512), p_limit int default 24, p_min_similarity double precision default 0.55)
returns table (product_id uuid, similarity double precision)
language sql stable security invoker set search_path = '' as $$
  with nn as (
    select pi.product_id, (pi.embedding operator(extensions.<=>) p_embedding) as dist
      from public.product_images pi
      join public.products p on p.id = pi.product_id
     where pi.embedding is not null and p.status = 'active'
     order by pi.embedding operator(extensions.<=>) p_embedding
     limit 300
  )
  select nn.product_id, 1 - min(nn.dist) as similarity
    from nn
   group by nn.product_id
  having 1 - min(nn.dist) >= p_min_similarity
   order by similarity desc
   limit least(greatest(p_limit, 1), 48);
$$;
grant execute on function public.search_products_by_image(extensions.vector, int, double precision) to anon, authenticated;

-- Admin re-indexing of images listed before visual search existed.
create or replace function private.admin_images_without_embedding(p_limit int) returns table (id bigint, storage_path text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not_allowed' using errcode = '42501'; end if;
  return query select pi.id, pi.storage_path from public.product_images pi where pi.embedding is null order by pi.id limit least(greatest(p_limit, 1), 200);
end; $$;

create or replace function private.admin_set_image_embedding(p_image bigint, p_embedding extensions.vector(512), p_model text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not_allowed' using errcode = '42501'; end if;
  update public.product_images set embedding = p_embedding, embedding_model = left(p_model, 60) where id = p_image;
end; $$;

revoke execute on function private.admin_images_without_embedding(int) from public;
revoke execute on function private.admin_set_image_embedding(bigint, extensions.vector, text) from public;
grant execute on function private.admin_images_without_embedding(int) to authenticated;
grant execute on function private.admin_set_image_embedding(bigint, extensions.vector, text) to authenticated;

create or replace function public.admin_images_without_embedding(p_limit int default 50) returns table (id bigint, storage_path text)
language sql stable security invoker set search_path = '' as $$ select * from private.admin_images_without_embedding(p_limit) $$;
create or replace function public.admin_set_image_embedding(p_image bigint, p_embedding extensions.vector(512), p_model text)
returns void language sql security invoker set search_path = '' as $$ select private.admin_set_image_embedding(p_image, p_embedding, p_model) $$;
revoke execute on function public.admin_images_without_embedding(int) from public, anon;
revoke execute on function public.admin_set_image_embedding(bigint, extensions.vector, text) from public, anon;
grant execute on function public.admin_images_without_embedding(int) to authenticated;
grant execute on function public.admin_set_image_embedding(bigint, extensions.vector, text) to authenticated;
