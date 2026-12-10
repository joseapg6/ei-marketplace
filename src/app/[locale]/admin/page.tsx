import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { AdminNav } from '@/components/AdminNav';
import { requireAdmin } from '@/lib/admin';
import type { Locale } from '@/i18n/routing';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Administração' };

const CARDS = ['vendas', 'banners', 'textos', 'vendedores', 'pedidos', 'repasses', 'indexar'] as const;
const ICONS: Record<(typeof CARDS)[number], string> = {
  vendas: 'M4 19V5M4 19h16M8 16v-5M12 16V8M16 16v-3',
  banners: 'M3 5h18v11H3zM8 20h8M12 16v4',
  textos: 'M4 6h16M4 12h10M4 18h7',
  vendedores: 'M3 9l1.5-5h15L21 9M4 9v11h16V9M9 20v-6h6v6',
  pedidos: 'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10',
  repasses: 'M3 7h18v10H3zM7 12h.01M17 12h.01M12 9.5a2.5 2.5 0 100 5 2.5 2.5 0 000-5z',
  indexar: 'M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M9 12a3 3 0 106 0 3 3 0 00-6 0z',
};

export default async function AdminHome({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { supabase } = await requireAdmin(locale, '/admin');
  const t = await getTranslations('cms');
  const [{ count: pending }, { count: banners }, { count: texts }] = await Promise.all([
    supabase.from('sellers').select('id', { count: 'exact', head: true }).eq('status', 'pending_review'),
    supabase.from('banners').select('id', { count: 'exact', head: true }),
    supabase.from('site_texts').select('key', { count: 'exact', head: true }),
  ]);
  const counts: Partial<Record<(typeof CARDS)[number], number | null>> = { vendedores: pending, banners, textos: texts };

  return (
    <>
      <Header variant="simple" />
      <main className="mx-auto flex w-full max-w-[1100px] flex-col gap-5 px-6 pb-14 pt-6">
        <AdminNav current="home" />
        <div><h1 className="text-2xl font-semibold">{t('home.title')}</h1><p className="text-neutral-600">{t('home.sub')}</p></div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CARDS.map((c) => (
            <Link key={c} href={`/admin/${c}`} className="card flex items-start gap-4 p-5 text-ei-ink no-underline hover:shadow-md">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-ei-blue-soft text-ei-blue">
                <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[c]} /></svg>
              </span>
              <span className="flex flex-col gap-1">
                <span className="flex items-center gap-2 font-semibold">{t(`nav.${c}`)}{counts[c] ? <span className="rounded-full bg-neutral-100 px-2 text-xs font-semibold text-neutral-600">{counts[c]}</span> : null}</span>
                <span className="text-sm text-neutral-600">{t(`home.${c}D`)}</span>
              </span>
            </Link>
          ))}
        </div>
      </main>
    </>
  );
}
