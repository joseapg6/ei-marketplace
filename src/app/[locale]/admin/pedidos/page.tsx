import { revalidatePath } from 'next/cache';
import { getLocale, getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link, redirect } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { kz } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';

export const metadata = { title: 'Operação de pedidos' };

type Sub = {
  id: string; status: string; net_kz: number | string; ready_at: string | null;
  sellers: { store_name: string; province: string; municipality: string | null } | null;
  orders: { number: string; shipping_method: string; shipping_address: Record<string, string>; buyer_phone: string | null } | null;
};

async function setStatus(formData: FormData) {
  'use server';
  const supabase = await createClient();
  await supabase.rpc('admin_set_suborder_status', { p_order_seller: String(formData.get('id')), p_status: String(formData.get('status')) });
  revalidatePath(`/${await getLocale()}/admin/pedidos`);
}

export default async function OpsOrders({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('ops');
  const to = await getTranslations('orders');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: '/entrar?next=/admin/pedidos', locale });
  const { data: admin } = await supabase.from('admins').select('user_id').eq('user_id', user!.id).maybeSingle();
  if (!admin) notFound();

  const { data } = await supabase.from('order_sellers')
    .select('id,status,net_kz,ready_at,sellers(store_name,province,municipality),orders(number,shipping_method,shipping_address,buyer_phone)')
    .in('status', ['paid', 'ready', 'collected']).order('created_at').limit(200);
  const subs = (data ?? []) as unknown as Sub[];

  return (
    <>
      <Header variant="simple" />
      <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-6 pb-14 pt-6">
        <nav className="flex gap-4 text-sm font-semibold"><Link href="/admin/vendedores">Lojas</Link><Link href="/admin/pedidos">{t('orders')}</Link><Link href="/admin/repasses">{t('payouts')}</Link></nav>
        <h1 className="text-2xl font-semibold">{t('orders')}</h1>
        <section className="card overflow-x-auto">
          {subs.length === 0 ? <p className="p-8 text-center">{t('empty')}</p> : (
            <table className="w-full min-w-[880px] text-sm">
              <thead><tr className="text-left text-xs text-neutral-500"><th className="px-4 py-3">{t('order')}</th><th className="px-4 py-3">{t('store')}</th><th className="px-4 py-3">{t('customer')}</th><th className="px-4 py-3">{t('status')}</th><th className="px-4 py-3" /></tr></thead>
              <tbody>
                {subs.map((s) => (
                  <tr key={s.id} className="border-t border-neutral-100 align-top">
                    <td className="px-4 py-3 font-semibold">{s.orders?.number}<br /><span className="text-xs font-normal text-neutral-500">{s.orders?.shipping_method}</span></td>
                    <td className="px-4 py-3">{s.sellers?.store_name}<br /><span className="text-xs text-neutral-500">{s.sellers?.municipality}, {s.sellers?.province}</span></td>
                    <td className="px-4 py-3">{s.orders?.shipping_address?.recipient} · {s.orders?.buyer_phone}<br /><span className="text-xs text-neutral-500">{s.orders?.shipping_address?.street}, {s.orders?.shipping_address?.municipality}</span></td>
                    <td className="px-4 py-3">{to(`store.${s.status}`)}<br /><span className="text-xs text-neutral-500">{kz(s.net_kz)}</span></td>
                    <td className="flex flex-wrap gap-2 px-4 py-3">
                      {s.status !== 'collected' && <form action={setStatus}><input type="hidden" name="id" value={s.id} /><input type="hidden" name="status" value="collected" /><button className="btn-soft !min-h-9 !px-3 !py-1 text-[13px]">{t('collected')}</button></form>}
                      <form action={setStatus}><input type="hidden" name="id" value={s.id} /><input type="hidden" name="status" value="delivered" /><button className="btn-primary !min-h-9 !px-3 !py-1 text-[13px]">{t('delivered')}</button></form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </main>
    </>
  );
}
