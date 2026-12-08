import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Header } from '@/components/Header';
import { ProductCard } from '@/components/ProductCard';
import { getCardsByIds } from '@/lib/products';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';
import { StarSmall } from '@/components/icons';

export default async function StorePage({ params }: { params: Promise<{ locale: Locale; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const t = await getTranslations('store');
  const tr = await getTranslations('reviews');
  const supabase = await createClient();
  const { data: s } = await supabase.from('sellers').select('id,store_name,province,verified,rating,review_count,created_at,status').eq('id', id).maybeSingle();
  if (!s || s.status !== 'active') notFound();
  const { data: prods } = await supabase.from('products').select('id').eq('seller_id', id).eq('status', 'active').order('created_at', { ascending: false }).limit(60);
  const cards = await getCardsByIds(locale, (prods ?? []).map((p) => p.id as string));
  const since = new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'pt-AO', { month: 'long', year: 'numeric' }).format(new Date(s.created_at));
  return (
    <>
      <Header />
      <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-6 pb-14 pt-6">
        <section className="card flex flex-wrap items-center gap-5 p-6">
          <span className="flex size-16 items-center justify-center rounded-full bg-ei-navy text-2xl font-bold text-ei-yellow" aria-hidden="true">{s.store_name.slice(0, 1).toUpperCase()}</span>
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold">{s.store_name}</h1>
            <span className="text-sm text-neutral-600">{s.province} · {t('since', { date: since })}{s.verified ? ` · ${t('verified')}` : ''}</span>
            {s.rating != null && <span className="text-sm"><StarSmall /> {Number(s.rating).toFixed(1)} · {tr('count', { count: s.review_count })}</span>}
          </div>
        </section>
        <h2 className="text-xl font-semibold">{t('products')}</h2>
        {cards.length === 0 ? <p className="card p-10 text-center">{t('empty')}</p> : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4">{cards.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        )}
      </main>
    </>
  );
}
