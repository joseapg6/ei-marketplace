'use server';

import { revalidatePath } from 'next/cache';
import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/routing';
import { createClient } from '@/lib/supabase/server';
import { PROVINCES } from '@/lib/angola';


const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? '').trim().slice(0, max);
const num = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? '').replace(/[^\d.,]/g, '').replace(/\./g, '').replace(',', '.');
  return v === '' ? null : Number(v);
};

async function requireUser() {
  const locale = await getLocale();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: '/entrar?next=/vender', locale });
  return { supabase, user: user!, locale };
}

export async function createSeller(formData: FormData) {
  const { supabase, user, locale } = await requireUser();
  const kind = str(formData, 'kind') === 'company' ? 'company' : 'individual';
  const storeName = str(formData, 'store_name', 80);
  const province = str(formData, 'province', 40);
  if (storeName.length < 2 || !(PROVINCES as readonly string[]).includes(province) || formData.get('terms') !== 'on') {
    redirect({ href: '/vender?e=1', locale });
  }
  const { data: seller, error } = await supabase
    .from('sellers')
    .insert({ user_id: user.id, kind, store_name: storeName, province, municipality: str(formData, 'municipality', 80) || null })
    .select('id')
    .single();
  if (error || !seller) {
    console.error('[createSeller]', error?.message);
    redirect({ href: '/vender?e=1', locale });
  }
  const iban = str(formData, 'iban', 40).toUpperCase();
  const { error: privErr } = await supabase.from('seller_private').insert({
    seller_id: seller!.id,
    nif: str(formData, 'nif', 30) || null,
    phone: str(formData, 'phone', 30) || null,
    email: str(formData, 'email', 120) || null,
    address: str(formData, 'address', 200) || null,
    bank_name: str(formData, 'bank', 80) || null,
    iban: iban || null,
    account_holder: str(formData, 'holder', 120) || null,
  });
  if (privErr) console.error('[createSeller.private]', privErr.message);
  redirect({ href: '/vender/anunciar', locale });
}

export async function createProduct(formData: FormData) {
  const { supabase, user, locale } = await requireUser();
  const { data: seller } = await supabase.from('sellers').select('id').eq('user_id', user.id).maybeSingle();
  if (!seller) redirect({ href: '/vender', locale });

  const price = num(formData, 'price');
  const oldPrice = num(formData, 'old_price');
  const stock = Math.max(0, Math.floor(Number(formData.get('stock') ?? 0) || 0));
  const titlePt = str(formData, 'title_pt', 160);
  if (titlePt.length < 5 || price == null || !(price >= 0)) redirect({ href: '/vender/anunciar?e=1', locale });

  const categoryId = Number(formData.get('category_id')) || null;
  const status = formData.get('intent') === 'draft' ? 'draft' : 'active';

  const { data: product, error } = await supabase
    .from('products')
    .insert({
      seller_id: seller!.id,
      category_id: categoryId,
      title_pt: titlePt,
      title_zh: str(formData, 'title_zh', 160) || null,
      description_pt: str(formData, 'description_pt', 5000) || null,
      description_zh: str(formData, 'description_zh', 5000) || null,
      brand: str(formData, 'brand', 80) || null,
      model: str(formData, 'model', 80) || null,
      color: str(formData, 'color', 40) || null,
      condition: formData.get('condition') === 'used' ? 'used' : 'new',
      price_kz: price,
      old_price_kz: oldPrice && oldPrice > price! ? oldPrice : null,
      stock,
      sku: str(formData, 'sku', 60) || null,
      listing_type: formData.get('listing_type') === 'premium' ? 'premium' : 'classic',
      shipping_mode: formData.get('shipping_mode') === 'arrange' ? 'arrange' : 'ei',
      free_shipping: formData.get('free_shipping') === 'on',
      status,
    })
    .select('id')
    .single();
  if (error || !product) {
    console.error('[createProduct]', error?.message);
    redirect({ href: '/vender/anunciar?e=1', locale });
  }

  // Photos: stored under <user_id>/<product_id>/ so the storage policy can check ownership.
  const files = formData.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0).slice(0, 10);
  let pos = 0;
  for (const file of files) {
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) continue;
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'jpg';
    const path = `${user.id}/${product!.id}/${pos}-${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await supabase.storage.from('product-images').upload(path, file, { contentType: file.type, upsert: false });
    if (upErr) { console.error('[createProduct.upload]', upErr.message); continue; }
    await supabase.from('product_images').insert({ product_id: product!.id, storage_path: path, position: pos });
    pos++;
  }

  revalidatePath(`/${locale}`);
  redirect({ href: '/vender/anuncios?ok=1', locale });
}

export async function setProductStatus(formData: FormData) {
  const { supabase, locale } = await requireUser();
  const id = String(formData.get('id') ?? '');
  const status = formData.get('status') === 'paused' ? 'paused' : 'active';
  const { error } = await supabase.from('products').update({ status }).eq('id', id);
  if (error) console.error('[setProductStatus]', error.message);
  revalidatePath(`/${locale}/vender/anuncios`);
}
