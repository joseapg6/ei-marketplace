import { getTranslations, setRequestLocale } from 'next-intl/server';
import { redirect } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { ProductCard } from '@/components/ProductCard';
import { getCardsByIds } from '@/lib/products';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';

export const metadata = { title: 'Favoritos' };

export default async function FavoritesPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('fav');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: '/entrar?next=/favoritos', locale });
  const { data } = await supabase.from('favorites').select('product_id').order('created_at', { ascending: false }).limit(100);
  const cards = await getCardsByIds(locale, (data ?? []).map((f) => f.product_id as string));
  return (
    <>
      <Header />
      <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-6 pb-14 pt-6">
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        {cards.length === 0 ? <p className="card p-10 text-center">{t('empty')}</p> : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-4">{cards.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        )}
      </main>
    </>
  );
}
