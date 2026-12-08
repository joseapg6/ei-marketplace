import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { ProductCard } from '@/components/ProductCard';
import { searchProducts, type Sort } from '@/lib/products';
import type { Locale } from '@/i18n/routing';

export const metadata = { title: 'Busca' };

type SP = { q?: string; sort?: string; cond?: string; cat?: string; min?: string; max?: string };

export default async function SearchPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<SP> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const t = await getTranslations('search');
  const tc = await getTranslations('common');
  const th = await getTranslations('header');
  const q = (sp.q ?? '').slice(0, 120);
  const sort: Sort = sp.sort === 'low' || sp.sort === 'high' ? sp.sort : 'relevant';
  const condition = sp.cond === 'new' || sp.cond === 'used' ? sp.cond : undefined;
  const cat = sp.cat && /^[a-z-]{2,40}$/.test(sp.cat) ? sp.cat : undefined;
  const price = (v?: string) => { const n = Number(String(v ?? '').replace(/\D/g, '')); return n > 0 ? n : undefined; };
  const minPrice = price(sp.min);
  const maxPrice = price(sp.max);
  const results = await searchProducts(locale, { q, sort, condition, category: cat, minPrice, maxPrice });

  return (
    <>
      <Header query={q} />
      <main className="mx-auto flex w-full max-w-[1200px] flex-wrap items-start gap-5 px-6 pb-14 pt-4">
        <form className="flex max-w-[260px] flex-[1_1_230px] flex-col gap-5" method="get">
          <input type="hidden" name="q" value={q} />
          {cat && <input type="hidden" name="cat" value={cat} />}
          <div>
            <h1 className="text-[26px] font-semibold capitalize">{q || t('relevant')}</h1>
            <span className="text-sm text-neutral-600">{t('results', { count: results.length })}</span>
          </div>
          <Link href="/busca/imagem" className="card flex min-h-12 items-center gap-3 px-3.5 text-sm font-semibold text-ei-blue no-underline">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
            {th('photoSearch')}
          </Link>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 font-semibold">{t('condition')}</legend>
            {(['', 'new', 'used'] as const).map((c) => (
              <label key={c || 'all'} className="flex items-center gap-2 text-sm text-neutral-600">
                <input type="radio" name="cond" value={c} defaultChecked={(condition ?? '') === c} className="accent-ei-blue" />
                {c === '' ? t('relevant') : tc(c)}
              </label>
            ))}
          </fieldset>
          <label className="field">{t('sort')}
            <select name="sort" defaultValue={sort}>
              <option value="relevant">{t('relevant')}</option>
              <option value="low">{t('low')}</option>
              <option value="high">{t('high')}</option>
            </select>
          </label>
          <fieldset className="flex min-w-0 flex-col gap-2">
            <legend className="mb-1 font-semibold">{t('price')} (Kz)</legend>
            <div className="flex gap-2">
              <label className="field min-w-0 flex-1 text-xs">{t('minPrice')}<input name="min" inputMode="numeric" className="w-full min-w-0" defaultValue={minPrice ?? ''} /></label>
              <label className="field min-w-0 flex-1 text-xs">{t('maxPrice')}<input name="max" inputMode="numeric" className="w-full min-w-0" defaultValue={maxPrice ?? ''} /></label>
            </div>
          </fieldset>
          <button type="submit" className="btn-primary">{t('apply')}</button>
        </form>

        <section className="flex min-w-0 flex-[999_1_600px] flex-col gap-3">
          {results.some((p) => p.demo) && <p className="rounded bg-ei-blue-soft px-3 py-2 text-[13px] text-ei-blue">{tc('demo')}</p>}
          {results.length === 0 ? (
            <p className="card p-8 text-center text-neutral-600">{t('empty')}</p>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(210px,1fr))] gap-3">
              {results.map((p) => <ProductCard key={p.id} p={p} />)}
            </div>
          )}
        </section>
      </main>
    </>
  );
}
