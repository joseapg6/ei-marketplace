import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { discountPct, kz } from '@/lib/format';
import { getProduct } from '@/lib/products';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';
import { addToCart, askQuestion, toggleFavorite } from './actions';

export async function generateMetadata({ params }: { params: Promise<{ locale: Locale; id: string }> }) {
  const { locale, id } = await params;
  const p = await getProduct(locale, id);
  return p ? { title: p.title, description: `${p.title} — ${kz(p.price)}` } : { title: 'Ei' };
}

export default async function ProductPage({ params }: { params: Promise<{ locale: Locale; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const p = await getProduct(locale, id);
  if (!p) notFound();
  const t = await getTranslations('product');
  const tc = await getTranslations('common');
  const tf = await getTranslations('fav');
  const tr = await getTranslations('reviews');
  const ts = await getTranslations('store');
  const off = discountPct(p.price, p.oldPrice);

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: questions } = p.demo
    ? { data: [] as { id: number; question: string; answer: string | null }[] }
    : await supabase.from('questions').select('id,question,answer').eq('product_id', p.id).order('created_at', { ascending: false }).limit(20);
  const [{ data: fav }, { data: reviews }] = p.demo
    ? [{ data: null }, { data: [] as { id: number; rating: number; comment: string | null; created_at: string }[] }]
    : await Promise.all([
        user ? supabase.from('favorites').select('product_id').eq('product_id', p.id).maybeSingle() : Promise.resolve({ data: null }),
        supabase.from('reviews').select('id,rating,comment,created_at').eq('product_id', p.id).order('created_at', { ascending: false }).limit(20),
      ]);
  const isFav = Boolean(fav);
  const revs = reviews ?? [];
  const avg = revs.length ? revs.reduce((a, r) => a + r.rating, 0) / revs.length : null;
  const stars = (n: number) => '★★★★★'.slice(0, Math.round(n)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(n));

  return (
    <>
      <Header />
      <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-3 px-6 pb-14 pt-3.5">
        <div className="flex flex-wrap justify-between gap-2 text-[13px]">
          <Link href="/busca">{t('back')}</Link>
          <Link href="/vender/anunciar">{t('sellSame')}</Link>
        </div>

        <section className="card flex flex-wrap gap-7 p-6">
          <div className="flex flex-[1_1_400px] gap-3">
            <div className="flex flex-col gap-2">
              {p.images.slice(0, 8).map((src, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={src} alt="" className="size-13 rounded-md border border-neutral-300 bg-neutral-100 object-cover" />
              ))}
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.images[0]} alt={p.title} className="aspect-square max-h-[480px] min-w-0 flex-1 rounded-md bg-neutral-100 object-contain" />
          </div>

          <div className="flex flex-[1_1_320px] flex-col gap-2.5">
            <span className="text-[13px] text-neutral-600">{tc(p.condition)} | +{p.sold} {tc('sold')}</span>
            <h1 className="text-[22px] font-semibold leading-snug">{p.title}</h1>
            {p.rating != null && <span className="text-[13px] text-neutral-600">{p.rating.toFixed(1)} <span className="text-ei-blue">★★★★★</span></span>}
            {off != null && <span className="text-sm text-neutral-500 line-through">{kz(p.oldPrice)}</span>}
            <span className="flex items-center gap-2"><span className="text-[34px]">{kz(p.price)}</span>{off != null && <span className="text-base font-semibold text-ei-green">{off}% {tc('off')}</span>}</span>
            {(p.brand || p.model || p.color) && (
              <ul className="mt-2 list-disc pl-5 text-sm leading-7">
                {p.brand && <li>{p.brand}</li>}{p.model && <li>{p.model}</li>}{p.color && <li>{p.color}</li>}
              </ul>
            )}
          </div>

          <aside className="flex max-w-[320px] flex-[1_1_280px] flex-col gap-2.5 self-start rounded-lg border border-neutral-200 p-4">
            {!p.demo && (
              <form action={toggleFavorite} className="self-end">
                <input type="hidden" name="productId" value={p.id} />
                <input type="hidden" name="on" value={isFav ? '1' : '0'} />
                <button aria-pressed={isFav} aria-label={isFav ? tf('remove') : tf('add')} title={isFav ? tf('remove') : tf('add')} className="flex size-10 items-center justify-center rounded-full text-ei-blue hover:bg-[#E3EDFB]">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill={isFav ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.5-9.2C1 8 3.4 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.6 0 6 3.5 4.5 7.3C19.5 16.4 12 21 12 21z" /></svg>
                </button>
              </form>
            )}
            <span className="font-semibold text-ei-green">{p.bulky ? tc('shipCar') : tc('shipMoto')}</span>
            <span className="text-[13px] text-neutral-600">{t('arrives')}</span>
            <span className="font-semibold">{p.stock > 0 ? t('stock') : t('outOfStock')}</span>
            <form action={addToCart} className="flex flex-col gap-2.5">
              <input type="hidden" name="productId" value={p.id} />
              <label className="field">{t('qty')}
                <input type="number" name="qty" min={1} max={Math.max(1, Math.min(99, p.stock))} defaultValue={1} />
              </label>
              <button name="intent" value="buy" className="btn-primary" disabled={p.demo || p.stock < 1}>{t('buyNow')}</button>
              <button name="intent" value="add" className="btn-soft" disabled={p.demo || p.stock < 1}>{t('addCart')}</button>
            </form>
            {p.seller && (
              <span className="flex flex-col gap-0.5 text-sm">
                <span>{t('soldBy')} <b>{p.seller.storeName}</b>{p.seller.verified ? ` · ${ts('verified')}` : ''}</span>
                <Link href={`/loja/${p.seller.id}`} className="text-[13px]">{ts('see')}</Link>
              </span>
            )}
            <span className="text-[13px] text-neutral-600"><b className="text-ei-blue">{t('returnT')}</b> {t('returnD')}</span>
            <span className="text-[13px] text-neutral-600"><b className="text-ei-blue">{t('guarT')}</b> {t('guarD')}</span>
            <div className="mt-2 border-t border-neutral-200 pt-3 text-[13px] text-neutral-600"><b className="block text-ei-ink">{t('payTitle')}</b>{t('pays')}</div>
          </aside>
        </section>

        <section className="card flex flex-col gap-3.5 p-6">
          <h2 className="text-[22px] font-medium">{t('desc')}</h2>
          <p className="whitespace-pre-line text-[15px] leading-relaxed text-neutral-600">{p.description || t('noDesc')}</p>
          <h2 className="mt-3 text-[22px] font-medium">{tr('title')}</h2>
          {avg == null ? <p className="text-sm text-neutral-600">{tr('none')}</p> : (
            <div className="flex flex-col gap-3">
              <p className="flex items-center gap-3"><span className="text-4xl font-semibold">{avg.toFixed(1)}</span><span className="text-ei-blue" aria-label={tr('stars', { n: avg.toFixed(1) })}>{stars(avg)}</span><span className="text-sm text-neutral-600">{tr('count', { count: revs.length })}</span></p>
              <ul className="flex flex-col gap-3">
                {revs.map((r) => (
                  <li key={r.id} className="border-t border-neutral-100 pt-3 text-sm"><span className="text-ei-blue" aria-label={tr('stars', { n: r.rating })}>{stars(r.rating)}</span>{r.comment && <p className="mt-1 text-neutral-700">{r.comment}</p>}</li>
                ))}
              </ul>
            </div>
          )}
          <h2 className="mt-3 text-[22px] font-medium">{t('qa')}</h2>
          {user ? (
            <form action={askQuestion} className="flex flex-wrap gap-2">
              <input type="hidden" name="productId" value={p.id} />
              <label htmlFor="question" className="sr-only">{t('askPh')}</label>
              <input id="question" name="question" required minLength={3} maxLength={500} placeholder={t('askPh')} disabled={p.demo} className="min-w-0 flex-[1_1_280px] rounded-md border border-neutral-300 p-3" />
              <button className="btn-primary" disabled={p.demo}>{t('ask')}</button>
            </form>
          ) : (
            <p className="text-sm"><Link href={`/entrar?next=/produto/${p.id}`}>{t('loginToAsk')}</Link></p>
          )}
          <ul className="flex flex-col gap-3">
            {(questions ?? []).map((q) => (
              <li key={q.id} className="text-sm"><p>{q.question}</p>{q.answer && <p className="pl-4 text-neutral-600">↳ {q.answer}</p>}</li>
            ))}
          </ul>
        </section>
      </main>
    </>
  );
}
