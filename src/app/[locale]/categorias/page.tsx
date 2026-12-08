import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { CATEGORY_ICONS } from '@/lib/categories';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';

export const metadata = { title: 'Categorias' };

export default async function CategoriesPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('home');
  const supabase = await createClient();
  const { data: cats } = await supabase.from('categories').select('slug,name_pt,name_zh').is('parent_id', null).order('position');
  return (
    <>
      <Header />
      <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-6 pb-14 pt-6">
        <h1 className="text-2xl font-semibold">{t('cats')}</h1>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-6">
          {(cats ?? []).map((c) => (
            <Link key={c.slug} href={`/busca?cat=${c.slug}`} className="card flex min-h-[96px] items-stretch overflow-hidden text-ei-ink no-underline hover:shadow-md md:min-h-[124px]">
              <span className="flex w-[40%] shrink-0 items-center justify-center bg-neutral-100 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {CATEGORY_ICONS[c.slug] && <img src={CATEGORY_ICONS[c.slug]} alt="" loading="lazy" className="size-14 object-contain md:size-[72px]" />}
              </span>
              <span className="flex items-center px-3 text-sm font-semibold leading-snug md:px-5 md:text-[17px]">{locale === 'zh' ? c.name_zh : c.name_pt}</span>
            </Link>
          ))}
        </div>
      </main>
    </>
  );
}
