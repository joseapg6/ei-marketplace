import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Header } from '@/components/Header';
import { AdminNav } from '@/components/AdminNav';
import { requireAdmin } from '@/lib/admin';
import type { RecentOrder, SalesData } from '@/lib/sales-dashboard';
import type { Locale } from '@/i18n/routing';
import { SalesDashboard } from './SalesDashboard';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Vendas em tempo real' };

export default async function SalesPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ tv?: string }> }) {
  const { locale } = await params;
  const { tv } = await searchParams;
  setRequestLocale(locale);
  const { supabase } = await requireAdmin(locale, '/admin/vendas');
  const t = await getTranslations('cms.sales');
  const [{ data: dash }, { data: recent }] = await Promise.all([
    supabase.rpc('admin_sales_dashboard'),
    supabase.rpc('admin_recent_orders', { p_limit: 14 }),
  ]);

  // TV mode opens chrome-free so a wall display shows only the dashboard.
  if (tv === '1') {
    return <SalesDashboard initial={dash as SalesData} initialRecent={(recent ?? []) as RecentOrder[]} startTv />;
  }
  return (
    <>
      <Header variant="simple" />
      <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-6 pb-14 pt-6">
        <AdminNav current="vendas" />
        <div><h1 className="text-2xl font-semibold">{t('title')}</h1><p className="text-neutral-600">{t('sub')}</p></div>
        <SalesDashboard initial={dash as SalesData} initialRecent={(recent ?? []) as RecentOrder[]} />
      </main>
    </>
  );
}
