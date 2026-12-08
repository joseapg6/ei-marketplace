import { CategoryCarousel } from '@/components/CategoryCarousel';
import { CAROUSEL_PAGES, CATEGORY_ICONS } from '@/lib/categories';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { ProductCard } from '@/components/ProductCard';
import { listActive } from '@/lib/products';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';

export default async function Home({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const tc = await getTranslations('common');
  const products = await listActive(locale, 10);
  const supabase = await createClient();
  const { data: cats } = await supabase.from('categories').select('slug,name_pt,name_zh').order('position');

  return (
    <>
      <Header />
      <main className="flex flex-col gap-7 pb-14">
        <section className="bg-gradient-to-b from-ei-yellow via-[#FFF6A8] to-ei-bg px-6 pt-6">
          <div className="card mx-auto flex max-w-[1200px] flex-wrap items-center overflow-hidden">
            <div className="flex flex-[1_1_420px] flex-col gap-3.5 px-12 py-10">
              <span className="text-[13px] font-bold tracking-wide text-ei-blue">{t('heroTag')}</span>
              <h1 className="text-[40px] font-semibold leading-tight">{t('heroTitle')}</h1>
              <p className="text-neutral-600">{t('heroSub')}</p>
              <div className="flex flex-wrap gap-3 pt-1.5">
                <Link href="/busca" className="btn-primary">{t('heroCta')}</Link>
                <Link href="/cadastro" className="btn-soft">{t('heroCta2')}</Link>
              </div>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/img/banner.svg" alt="" className="max-h-80 w-0 min-w-[300px] flex-[1_1_360px] self-stretch object-cover" />
          </div>
        </section>

        <section className="card mx-auto flex w-[calc(100%-48px)] max-w-[1200px] flex-col gap-4 p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold">{t('deals')}</h2>
            <Link href="/busca" className="text-sm">{t('seeAll')}</Link>
          </div>
          {products.some((p) => p.demo) && <p className="rounded bg-ei-blue-soft px-3 py-2 text-[13px] text-ei-blue">{tc('demo')}</p>}
          <div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">
            {products.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
        </section>

        <CategoryCarousel
          title={t('cats')}
          allLabel={t('allCats')}
          prevLabel={t('prev')}
          nextLabel={t('next')}
          pages={CAROUSEL_PAGES.map((page) => page.map((slug) => {
            if (slug === 'mais') return { slug, name: t('moreCats'), icon: CATEGORY_ICONS.mais, href: '/categorias' };
            const c = (cats ?? []).find((x) => x.slug === slug);
            return { slug, name: c ? (locale === 'zh' ? c.name_zh : c.name_pt) : slug, icon: CATEGORY_ICONS[slug], href: `/busca?cat=${slug}` };
          }))}
        />

        <section className="mx-auto grid w-[calc(100%-48px)] max-w-[1200px] grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-3.5">
          {(['1', '2', '3'] as const).map((k) => (
            <div key={k} className="card flex flex-col items-center gap-2 px-6 py-7 text-center">
              <h3 className="text-[17px] font-semibold">{t(`trust${k}t`)}</h3>
              <p className="text-sm text-neutral-600">{t(`trust${k}d`)}</p>
            </div>
          ))}
        </section>
      </main>
    </>
  );
}
