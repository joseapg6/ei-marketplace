import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link, redirect } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { kz } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';

export const metadata = { title: 'As minhas compras' };

type Order = {
  id: string; number: string; status: string; total_kz: number | string; created_at: string;
  order_sellers: { id: string; status: string; sellers: { store_name: string } | null }[];
  order_items: { qty: number; unit_price_kz: number | string; products: { title_pt: string; title_zh: string | null } | null }[];
};

export default async function MyOrders({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('orders');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: '/entrar?next=/pedidos', locale });

  const { data } = await supabase.from('orders')
    .select('id,number,status,total_kz,created_at,order_sellers(id,status,sellers(store_name)),order_items(qty,unit_price_kz,products(title_pt,title_zh))')
    .eq('buyer_id', user!.id).order('created_at', { ascending: false }).limit(50);
  const orders = (data ?? []) as unknown as Order[];
  const fmt = new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'pt-AO', { dateStyle: 'medium', timeZone: 'Africa/Luanda' });

  return (
    <>
      <Header />
      <main className="mx-auto flex w-full max-w-[1000px] flex-col gap-4 px-6 pb-14 pt-6">
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        {orders.length === 0 && <p className="card p-10 text-center">{t('empty')}</p>}
        {orders.map((o) => (
          <article key={o.id} className="card flex flex-col gap-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col"><Link href={`/pedidos/${o.id}`} className="font-semibold text-ei-ink">{t('order')} {o.number}</Link><span className="text-[13px] text-neutral-500">{fmt.format(new Date(o.created_at))}</span></div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${o.status === 'pending_payment' ? 'bg-orange-50 text-orange-700' : o.status === 'paid' || o.status === 'delivered' ? 'bg-green-50 text-ei-green' : 'bg-neutral-100 text-neutral-600'}`}>{t(`status.${o.status}`)}</span>
            </div>
            <ul className="flex flex-col gap-1 text-sm">
              {o.order_items.map((i, k) => <li key={k}>{(locale === 'zh' && i.products?.title_zh) || i.products?.title_pt} × {i.qty}</li>)}
            </ul>
            {o.status !== 'pending_payment' && o.order_sellers.length > 0 && (
              <ul className="flex flex-wrap gap-2 text-xs">
                {o.order_sellers.map((s) => <li key={s.id} className="rounded bg-neutral-100 px-2 py-1">{s.sellers?.store_name}: {t(`store.${s.status}`)}</li>)}
              </ul>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-3">
              <span>{t('total')}: <strong>{kz(o.total_kz)}</strong></span>
              {o.status === 'pending_payment'
                ? <Link href={`/pagamento/${o.id}`} className="btn-primary">{t('pay')}</Link>
                : <Link href={`/pedidos/${o.id}`} className="text-sm font-semibold">{t('details')}</Link>}
            </div>
          </article>
        ))}
      </main>
    </>
  );
}
