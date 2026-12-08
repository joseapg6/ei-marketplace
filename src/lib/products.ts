import 'server-only';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';

export type ProductCard = {
  id: string;
  title: string;
  price: number;
  oldPrice: number | null;
  image: string;
  bulky: boolean;
  condition: 'new' | 'used';
  sold: number;
  rating: number | null;
  stock: number;
  demo?: boolean;
};

export type ProductDetail = ProductCard & {
  description: string | null;
  brand: string | null;
  model: string | null;
  color: string | null;
  images: string[];
  seller: { id: string; storeName: string; verified: boolean } | null;
};

export type Sort = 'relevant' | 'low' | 'high';

const BUCKET = 'product-images';
const FALLBACK = '/img/earbuds-black.svg';

export function publicImageUrl(path: string): string {
  if (path.startsWith('/') || path.startsWith('http')) return path;
  return `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path}`;
}

type Row = {
  id: string; title_pt: string; title_zh: string | null; price_kz: string | number; old_price_kz: string | number | null;
  bulky: boolean; condition: 'new' | 'used'; sold_count: number; rating: string | number | null; stock: number;
  product_images: { storage_path: string; position: number }[] | null;
};

const SELECT_CARD = 'id,title_pt,title_zh,price_kz,old_price_kz,bulky,condition,sold_count,rating,stock,product_images(storage_path,position)';

function toCard(r: Row, locale: Locale): ProductCard {
  const imgs = (r.product_images ?? []).sort((a, b) => a.position - b.position);
  return {
    id: r.id,
    title: (locale === 'zh' && r.title_zh) || r.title_pt,
    price: Number(r.price_kz),
    oldPrice: r.old_price_kz == null ? null : Number(r.old_price_kz),
    image: imgs[0] ? publicImageUrl(imgs[0].storage_path) : FALLBACK,
    bulky: r.bulky,
    condition: r.condition,
    sold: r.sold_count,
    rating: r.rating == null ? null : Number(r.rating),
    stock: r.stock,
  };
}

/** Escapes PostgREST "or" filter syntax and LIKE wildcards in user input. */
function likeTerm(q: string): string {
  return q.replace(/[%_\\]/g, (c) => '\\' + c).replace(/[,()]/g, ' ').trim();
}

export async function listActive(locale: Locale, limit = 12): Promise<ProductCard[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('products')
    .select(SELECT_CARD)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) console.error('[products.listActive]', error.message);
  const rows = (data ?? []) as unknown as Row[];
  return rows.length ? rows.map((r) => toCard(r, locale)) : demoProducts(locale).slice(0, limit);
}

export async function searchProducts(
  locale: Locale,
  opts: { q?: string; sort?: Sort; condition?: 'new' | 'used'; category?: string; minPrice?: number; maxPrice?: number; limit?: number },
): Promise<ProductCard[]> {
  const supabase = await createClient();
  let query = supabase.from('products').select(SELECT_CARD).eq('status', 'active');
  const term = opts.q ? likeTerm(opts.q) : '';
  if (term) query = query.or(`title_pt.ilike.%${term}%,title_zh.ilike.%${term}%`);
  if (opts.category) {
    const { data: cat } = await supabase.from('categories').select('id').eq('slug', opts.category).maybeSingle();
    if (cat) query = query.eq('category_id', cat.id);
  }
  if (opts.condition) query = query.eq('condition', opts.condition);
  if (opts.minPrice) query = query.gte('price_kz', opts.minPrice);
  if (opts.maxPrice) query = query.lte('price_kz', opts.maxPrice);
  if (opts.sort === 'low') query = query.order('price_kz', { ascending: true });
  else if (opts.sort === 'high') query = query.order('price_kz', { ascending: false });
  else query = query.order('sold_count', { ascending: false });
  const { data, error } = await query.limit(opts.limit ?? 48);
  if (error) console.error('[products.search]', error.message);
  const rows = (data ?? []) as unknown as Row[];
  if (rows.length) return rows.map((r) => toCard(r, locale));
  // Demo fallback only while the catalogue is empty.
  const { count } = await supabase.from('products').select('id', { count: 'exact', head: true }).eq('status', 'active');
  if (count) return [];
  const t = term.toLowerCase();
  return demoProducts(locale).filter((p) => !t || p.title.toLowerCase().includes(t));
}

export async function getProduct(locale: Locale, id: string): Promise<ProductDetail | null> {
  if (id.startsWith('demo-')) {
    const d = demoProducts(locale).find((p) => p.id === id);
    return d ? { ...d, description: null, brand: null, model: null, color: null, images: [d.image], seller: null } : null;
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('products')
    .select(`${SELECT_CARD},description_pt,description_zh,brand,model,color,sellers(id,store_name,verified)`)
    .eq('id', id)
    .maybeSingle();
  if (error || !data) return null;
  const r = data as unknown as Row & {
    description_pt: string | null; description_zh: string | null; brand: string | null; model: string | null; color: string | null;
    sellers: { id: string; store_name: string; verified: boolean } | null;
  };
  const card = toCard(r, locale);
  const imgs = (r.product_images ?? []).sort((a, b) => a.position - b.position).map((i) => publicImageUrl(i.storage_path));
  return {
    ...card,
    description: (locale === 'zh' && r.description_zh) || r.description_pt,
    brand: r.brand, model: r.model, color: r.color,
    images: imgs.length ? imgs : [FALLBACK],
    seller: r.sellers ? { id: r.sellers.id, storeName: r.sellers.store_name, verified: r.sellers.verified } : null,
  };
}

const DEMO: { pt: string; zh: string; old: number; price: number; img: string; sold: number; bulky?: boolean }[] = [
  { pt: 'Fone de ouvido Bluetooth com cancelamento de ruído', zh: '主动降噪蓝牙耳机', old: 59900, price: 24900, img: 'earbuds-black', sold: 5200 },
  { pt: 'Smart TV 32" HD com Wi-Fi', zh: '32 英寸高清智能电视 Wi-Fi', old: 339000, price: 189000, img: 'tv', sold: 870 , bulky: true },
  { pt: 'Aspirador de pó e água 1400W 20L', zh: '干湿两用吸尘器 1400W 20L', old: 125000, price: 69900, img: 'vacuum', sold: 1300 , bulky: true },
  { pt: 'Kit chaves combinadas 12 peças', zh: '组合扳手套装 12 件', old: 19900, price: 9900, img: 'wrenches', sold: 4100 },
  { pt: 'Tênis de corrida unissex', zh: '男女通用跑步鞋', old: 52000, price: 24900, img: 'sneaker', sold: 2600 },
  { pt: 'Cadeira ergonômica com apoio para pés', zh: '人体工学椅（带脚托）', old: 104000, price: 79900, img: 'chair', sold: 640 , bulky: true },
  { pt: 'Headphone Bluetooth over-ear com 40h de bateria', zh: '头戴式蓝牙耳机 40 小时续航', old: 93500, price: 47900, img: 'headphone-black', sold: 980 },
  { pt: 'Fone esportivo sem fio para treinos', zh: '运动无线耳机', old: 102000, price: 59900, img: 'sport-black', sold: 1500 },
];

export function demoProducts(locale: Locale): ProductCard[] {
  return DEMO.map((d, i) => ({
    id: `demo-${i + 1}`,
    title: locale === 'zh' ? d.zh : d.pt,
    price: d.price,
    oldPrice: d.old,
    image: `/img/${d.img}.svg`,
    bulky: d.bulky ?? false,
    condition: 'new',
    sold: d.sold,
    rating: 4.7,
    stock: 10,
    demo: true,
  }));
}

/** Cards for a list of product ids, keeping the given order (visual search results). */
export async function getCardsByIds(locale: Locale, ids: string[]): Promise<ProductCard[]> {
  if (ids.length === 0) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from('products').select(SELECT_CARD).in('id', ids).eq('status', 'active');
  if (error) console.error('[products.getCardsByIds]', error.message);
  const byId = new Map(((data ?? []) as unknown as Row[]).map((r) => [r.id, toCard(r, locale)]));
  return ids.map((id) => byId.get(id)).filter((c): c is ProductCard => Boolean(c));
}
