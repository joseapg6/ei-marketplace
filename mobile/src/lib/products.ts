import { publicImageUrl, supabase } from './supabase';

export type Product = {
  id: string;
  title_pt: string;
  title_zh: string | null;
  description_pt: string | null;
  description_zh: string | null;
  price_kz: number | string;
  old_price_kz: number | string | null;
  stock: number;
  bulky: boolean;
  sold_count: number;
  seller_id: string;
  sellers: { store_name: string; verified: boolean } | null;
  product_images: { storage_path: string; position: number }[];
};

const FIELDS = 'id,title_pt,title_zh,description_pt,description_zh,price_kz,old_price_kz,stock,bulky,sold_count,seller_id,sellers(store_name,verified),product_images(storage_path,position)';

export async function listActive(limit = 30): Promise<Product[]> {
  const { data } = await supabase.from('products').select(FIELDS).eq('status', 'active').order('created_at', { ascending: false }).limit(limit);
  return (data ?? []) as unknown as Product[];
}

export async function search(q: string): Promise<Product[]> {
  const { data } = await supabase.from('products').select(FIELDS).eq('status', 'active').or(`title_pt.ilike.%${q.replace(/[%,()]/g, ' ')}%,title_zh.ilike.%${q.replace(/[%,()]/g, ' ')}%`).limit(40);
  return (data ?? []) as unknown as Product[];
}

export async function getProduct(id: string): Promise<Product | null> {
  const { data } = await supabase.from('products').select(FIELDS).eq('id', id).maybeSingle();
  return (data as unknown as Product) ?? null;
}

export function firstImage(p: Product): string | null {
  const img = [...(p.product_images ?? [])].sort((a, b) => a.position - b.position)[0];
  return img ? publicImageUrl(img.storage_path) : null;
}

export function title(p: Product, lang: 'pt' | 'zh'): string {
  return (lang === 'zh' && p.title_zh) || p.title_pt;
}

export async function addToCart(productId: string, qty = 1): Promise<boolean> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { data: row } = await supabase.from('cart_items').select('qty').eq('product_id', productId).maybeSingle();
  if (row) await supabase.from('cart_items').update({ qty: Math.min(99, row.qty + qty) }).eq('product_id', productId);
  else await supabase.from('cart_items').insert({ user_id: user.id, product_id: productId, qty });
  return true;
}
