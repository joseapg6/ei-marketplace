import { revalidatePath } from 'next/cache';
import { getLocale, getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { kz } from '@/lib/format';
import { publicImageUrl } from '@/lib/products';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';

export const metadata = { title: 'Carrinho' };

type Item = {
  qty: number;
  products: { id: string; title_pt: string; title_zh: string | null; price_kz: number | string; stock: number; product_images: { storage_path: string; position: number }[] } | null;
};

async function updateQty(formData: FormData) {
  'use server';
  const productId = String(formData.get('productId') ?? '');
  const delta = Number(formData.get('delta') ?? 0);
  const supabase = await createClient();
  const { data: row } = await supabase.from('cart_items').select('qty').eq('product_id', productId).maybeSingle();
  if (!row) return;
  const qty = row.qty + delta;
  if (qty < 1 || formData.get('remove')) await supabase.from('cart_items').delete().eq('product_id', productId);
  else await supabase.from('cart_items').update({ qty: Math.min(99, qty) }).eq('product_id', productId);
  revalidatePath(`/${await getLocale()}/carrinho`);
}

export default async function CartPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('cart');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data } = user
    ? await supabase.from('cart_items').select('qty,products(id,title_pt,title_zh,price_kz,stock,product_images(storage_path,position))').order('added_at')
    : { data: [] };
  const items = ((data ?? []) as unknown as Item[]).filter((i) => i.products);
  const count = items.reduce((a, i) => a + i.qty, 0);
  const total = items.reduce((a, i) => a + i.qty * Number(i.products!.price_kz), 0);

  return (
    <>
      <Header />
      <main className="mx-auto flex w-full max-w-[1200px] flex-wrap items-start gap-5 px-6 pb-14 pt-6">
        <section className="card flex min-w-0 flex-[999_1_560px] flex-col">
          <div className="flex items-baseline justify-between border-b border-neutral-100 px-6 py-4">
            <h1 className="text-[22px] font-semibold">{t('title')}</h1>
            <span className="text-sm text-neutral-600">{count}</span>
          </div>
          {!user ? (
            <p className="p-10 text-center"><Link href="/entrar?next=/carrinho">{t('loginFirst')}</Link></p>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-3 p-12 text-center"><span className="text-lg font-semibold">{t('empty')}</span><Link href="/">{t('discover')}</Link></div>
          ) : (
            items.map(({ qty, products: p }) => {
              const img = [...(p!.product_images ?? [])].sort((a, b) => a.position - b.position)[0];
              return (
                <div key={p!.id} className="flex flex-wrap items-center gap-5 border-b border-neutral-100 px-6 py-5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img ? publicImageUrl(img.storage_path) : '/img/earbuds-black.svg'} alt="" className="size-22 rounded-md object-cover" />
                  <div className="flex flex-[1_1_240px] flex-col gap-1.5">
                    <Link href={`/produto/${p!.id}`} className="text-ei-ink">{(locale === 'zh' && p!.title_zh) || p!.title_pt}</Link>
                    <form action={updateQty}><input type="hidden" name="productId" value={p!.id} /><button name="remove" value="1" className="py-2 text-[13px] font-semibold text-ei-blue">{t('remove')}</button></form>
                  </div>
                  <div className="flex items-center rounded-md border border-neutral-300">
                    <form action={updateQty}><input type="hidden" name="productId" value={p!.id} /><input type="hidden" name="delta" value="-1" /><button aria-label="-" className="size-11 text-lg">−</button></form>
                    <span className="min-w-7 text-center font-semibold">{qty}</span>
                    <form action={updateQty}><input type="hidden" name="productId" value={p!.id} /><input type="hidden" name="delta" value="1" /><button aria-label="+" className="size-11 text-lg" disabled={qty >= p!.stock}>+</button></form>
                  </div>
                  <span className="w-32 text-right text-xl">{kz(qty * Number(p!.price_kz))}</span>
                </div>
              );
            })
          )}
        </section>
        <aside className="card flex max-w-[380px] flex-[1_1_300px] flex-col gap-3.5 p-6">
          <h2 className="text-lg font-semibold">{t('summary')}</h2>
          <div className="flex justify-between"><span>{t('products')} ({count})</span><span>{kz(total)}</span></div>
          <div className="flex justify-between"><span>{t('ship')}</span><span className="text-sm text-neutral-600">{t('free')}</span></div>
          <div className="flex justify-between border-t border-neutral-100 pt-3.5 text-xl font-semibold"><span>{t('products')}</span><span>{kz(total)}</span></div>
          {items.length > 0 ? <Link href="/checkout" className="btn-primary">{t('checkout')}</Link> : <button className="btn-primary" disabled>{t('checkout')}</button>}
        </aside>
      </main>
    </>
  );
}
