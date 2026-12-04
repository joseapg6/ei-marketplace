import { revalidatePath } from 'next/cache';
import { getLocale, getTranslations, setRequestLocale } from 'next-intl/server';
import { Link, redirect } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { kz } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';

export const metadata = { title: 'Vendas' };

type Sub = {
  id: string; status: string; subtotal_kz: number | string; commission_kz: number | string; net_kz: number | string; created_at: string;
  orders: { number: string; shipping_method: string; shipping_address: Record<string, string>; order_items: { qty: number; seller_id: string; products: { title_pt: string; title_zh: string | null } | null }[] } | null;
};

async function markReady(formData: FormData) {
  'use server';
  const supabase = await createClient();
  await supabase.rpc('seller_mark_ready', { p_order_seller: String(formData.get('id')) });
  revalidatePath(`/${await getLocale()}/vender/vendas`);
}

export default async function SalesPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('sales');
  const to = await getTranslations('orders');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: '/entrar?next=/vender/vendas', locale });
  const { data: seller } = await supabase.from('sellers').select('id').eq('user_id', user!.id).maybeSingle();
  if (!seller) redirect({ href: '/vender', locale });

  const { data } = await supabase.from('order_sellers')
    .select('id,status,subtotal_kz,commission_kz,net_kz,created_at,orders(number,shipping_method,shipping_address,order_items(qty,seller_id,products(title_pt,title_zh)))')
    .eq('seller_id', seller!.id).neq('status', 'pending_payment').order('created_at', { ascending: false }).limit(100);
  const subs = (data ?? []) as unknown as Sub[];

  return (
    <>
      <Header variant="simple" />
      <main className="mx-auto flex w-full max-w-[1100px] flex-col gap-4 px-6 pb-14 pt-6">
        <nav className="flex gap-4 text-sm font-semibold"><Link href="/vender/anuncios">Anúncios</Link><Link href="/vender/vendas">{t('title')}</Link><Link href="/vender/repasses">Repasses</Link></nav>
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <p className="text-sm text-neutral-600">{t('note')}</p>
        {subs.length === 0 && <p className="card p-10 text-center">{t('empty')}</p>}
        {subs.map((s) => (
          <article key={s.id} className="card flex flex-col gap-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-semibold">{to('order')} {s.orders?.number}</span>
              <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-xs font-semibold">{to(`store.${s.status}`)}</span>
            </div>
            <ul className="text-sm">
              {(s.orders?.order_items ?? []).filter((i) => i.seller_id === seller!.id).map((i, k) => <li key={k}>{(locale === 'zh' && i.products?.title_zh) || i.products?.title_pt} × {i.qty}</li>)}
            </ul>
            {s.orders?.shipping_method !== 'pickup' && (
              <p className="text-[13px] text-neutral-600">{t('recipient')}: {s.orders?.shipping_address?.recipient} · {s.orders?.shipping_address?.municipality}, {s.orders?.shipping_address?.province}</p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-3 text-sm">
              <span>{t('gross')}: {kz(s.subtotal_kz)} · {t('commission')}: − {kz(s.commission_kz)} · <strong>{t('net')}: {kz(s.net_kz)}</strong></span>
              {s.status === 'paid' && (
                <form action={markReady}><input type="hidden" name="id" value={s.id} /><button className="btn-primary">{t('markReady')}</button></form>
              )}
            </div>
          </article>
        ))}
      </main>
    </>
  );
}
