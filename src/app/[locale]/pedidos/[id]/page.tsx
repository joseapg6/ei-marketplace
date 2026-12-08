import { revalidatePath } from 'next/cache';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations, setRequestLocale } from 'next-intl/server';
import { Link, redirect } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { kz } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';
import { IconArrowLeft } from '@/components/icons';

export const metadata = { title: 'Pedido' };

type Order = {
  id: string; number: string; status: string; created_at: string; paid_at: string | null; subtotal_kz: number | string; shipping_kz: number | string; total_kz: number | string;
  shipping_method: string; shipping_address: Record<string, string>; payment_method: 'gpo' | 'reference'; buyer_id: string;
  order_sellers: { id: string; seller_id: string; status: string; ready_at: string | null; collected_at: string | null; delivered_at: string | null; sellers: { id: string; store_name: string } | null }[];
  order_items: { product_id: string; seller_id: string; qty: number; unit_price_kz: number | string; products: { title_pt: string; title_zh: string | null } | null }[];
};

async function cancel(formData: FormData) {
  'use server';
  const id = String(formData.get('id'));
  const supabase = await createClient();
  const { error } = await supabase.rpc('cancel_order', { p_order: id });
  if (error) console.error('[cancel_order]', error.message);
  revalidatePath(`/${await getLocale()}/pedidos/${id}`);
}

async function review(formData: FormData) {
  'use server';
  const orderId = String(formData.get('order_id'));
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const rating = Math.min(5, Math.max(1, Number(formData.get('rating')) || 5));
  const { error } = await supabase.from('reviews').insert({
    order_id: orderId, product_id: String(formData.get('product_id')), seller_id: String(formData.get('seller_id')),
    buyer_id: user?.id, rating, comment: String(formData.get('comment') ?? '').trim().slice(0, 1000) || null,
  });
  if (error) console.error('[review]', error.message);
  revalidatePath(`/${await getLocale()}/pedidos/${orderId}`);
}

export default async function OrderDetail({ params }: { params: Promise<{ locale: Locale; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const t = await getTranslations('order');
  const to = await getTranslations('orders');
  const tr = await getTranslations('reviews');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: `/entrar?next=/pedidos/${id}`, locale });
  const { data } = await supabase.from('orders')
    .select('id,number,status,created_at,paid_at,subtotal_kz,shipping_kz,total_kz,shipping_method,shipping_address,payment_method,buyer_id,order_sellers(id,seller_id,status,ready_at,collected_at,delivered_at,sellers(id,store_name)),order_items(product_id,seller_id,qty,unit_price_kz,products(title_pt,title_zh))')
    .eq('id', id).maybeSingle();
  const o = data as unknown as Order | null;
  if (!o || o.buyer_id !== user!.id) notFound();
  const { data: myReviews } = await supabase.from('reviews').select('product_id').eq('order_id', id);
  const reviewed = new Set((myReviews ?? []).map((r) => r.product_id as string));
  const fmt = new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'pt-AO', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Luanda' });
  const d = (v: string | null) => (v ? fmt.format(new Date(v)) : null);
  const a = o.shipping_address ?? {};
  const closed = o.status === 'cancelled' || o.status === 'expired';

  return (
    <>
      <Header />
      <main className="mx-auto flex w-full max-w-[1000px] flex-col gap-4 px-6 pb-14 pt-6">
        <Link href="/pedidos" className="text-sm"><IconArrowLeft className="inline size-4 align-[-3px]" /> {t('back')}</Link>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold">{t('title', { number: o.number })}</h1>
          <span className="rounded-full bg-neutral-100 px-3 py-1 text-sm font-semibold">{to(`status.${o.status}`)}</span>
        </div>

        {o.status === 'pending_payment' && (
          <div className="card flex flex-wrap items-center gap-3 p-4">
            <Link href={`/pagamento/${o.id}`} className="btn-primary">{t('pay')}</Link>
            <form action={cancel}><input type="hidden" name="id" value={o.id} /><button className="btn-soft">{t('cancel')}</button></form>
          </div>
        )}

        {o.order_sellers.map((os) => {
          const steps: [string, string | null, boolean][] = [
            [t('steps.placed'), d(o.created_at), true],
            [t('steps.paid'), d(o.paid_at), Boolean(o.paid_at)],
            [t('steps.ready'), d(os.ready_at), Boolean(os.ready_at) || ['collected', 'delivered'].includes(os.status)],
            [t('steps.collected'), d(os.collected_at), Boolean(os.collected_at)],
            [t('steps.delivered'), d(os.delivered_at), os.status === 'delivered'],
          ];
          const items = o.order_items.filter((i) => i.seller_id === os.seller_id);
          return (
            <section key={os.id} className="card flex flex-col gap-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{t('store')}: <Link href={`/loja/${os.seller_id}`}>{os.sellers?.store_name}</Link></span>
                <span className="text-sm text-neutral-600">{to(`store.${os.status}`)}</span>
              </div>
              {!closed && (
                <ol className="grid grid-cols-5 gap-1" aria-label="Estado da entrega">
                  {steps.map(([label, when, done], i) => (
                    <li key={i} className="flex flex-col items-center gap-1 text-center">
                      <span className={`size-4 rounded-full ${done ? 'bg-ei-green' : 'bg-neutral-300'}`} aria-hidden="true" />
                      <span className={`text-xs ${done ? 'font-semibold' : 'text-neutral-500'}`}>{label}</span>
                      {done && when && <span className="text-[11px] text-neutral-500">{when}</span>}
                    </li>
                  ))}
                </ol>
              )}
              <ul className="flex flex-col gap-3">
                {items.map((i) => (
                  <li key={i.product_id} className="flex flex-col gap-2 border-t border-neutral-100 pt-3">
                    <div className="flex flex-wrap justify-between gap-2 text-sm">
                      <Link href={`/produto/${i.product_id}`}>{(locale === 'zh' && i.products?.title_zh) || i.products?.title_pt} × {i.qty}</Link>
                      <span>{kz(Number(i.unit_price_kz) * i.qty)}</span>
                    </div>
                    {os.status === 'delivered' && (reviewed.has(i.product_id) ? (
                      <span className="text-sm text-ei-green">{tr('thanks')}</span>
                    ) : (
                      <form action={review} className="flex flex-wrap items-end gap-2 rounded-md bg-neutral-50 p-3">
                        <input type="hidden" name="order_id" value={o.id} />
                        <input type="hidden" name="product_id" value={i.product_id} />
                        <input type="hidden" name="seller_id" value={i.seller_id} />
                        <label className="field">{tr('rating')}
                          <select name="rating" defaultValue="5">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n}/5</option>)}</select>
                        </label>
                        <label className="field min-w-0 flex-1">{tr('comment')}<input name="comment" maxLength={1000} /></label>
                        <button className="btn-primary">{tr('send')}</button>
                      </form>
                    ))}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}

        <section className="card grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-5 p-5 text-sm">
          <div className="flex flex-col gap-1">
            <h2 className="font-semibold">{t('address')}</h2>
            {o.shipping_method === 'pickup' ? <span>{t('pickup')}</span> : <span>{a.recipient}<br />{a.street}{a.landmark ? ` (${a.landmark})` : ''}<br />{a.municipality}, {a.province}</span>}
          </div>
          <div className="flex flex-col gap-1">
            <h2 className="font-semibold">{t('payment')}</h2>
            <span>{o.payment_method === 'gpo' ? t('gpo') : t('reference')}</span>
            <span className="flex justify-between"><span>{t('products')}</span><span>{kz(o.subtotal_kz)}</span></span>
            <span className="flex justify-between"><span>{t('ship')}</span><span>{Number(o.shipping_kz) ? kz(o.shipping_kz) : t('free')}</span></span>
            <span className="flex justify-between font-semibold"><span>{t('total')}</span><span>{kz(o.total_kz)}</span></span>
          </div>
        </section>
      </main>
    </>
  );
}
