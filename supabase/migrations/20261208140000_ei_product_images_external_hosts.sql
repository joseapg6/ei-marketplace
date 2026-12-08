-- Product photos are either files in our storage bucket or links to free image banks (Unsplash, Pexels, Wikimedia Commons).
-- Any other external host is refused, so a listing cannot embed arbitrary third-party URLs (tracking pixels, etc.).
alter table public.product_images add constraint product_images_path_allowed check (
  storage_path !~ '^[a-z]+://'
  or storage_path ~ '^https://(images\.unsplash\.com|images\.pexels\.com|upload\.wikimedia\.org)/'
);
