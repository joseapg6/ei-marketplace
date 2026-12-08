'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { kz } from '@/lib/format';
import type { PaymentView } from '@/lib/payments';
import { IconCheck } from '@/components/icons';

export function PaymentStatus({ initial }: { initial: PaymentView }) {
  const t = useTranslations('payment');
  const locale = useLocale();
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const done = v.orderStatus !== 'pending_payment';
  useEffect(() => {
    if (done) return;
    const id = setInterval(async () => {
      const res = await fetch(`/api/payments/${v.orderId}`, { cache: 'no-store' });
      if (res.ok) setV(await res.json());
    }, 4000);
    return () => clearInterval(id);
  }, [done, v.orderId]);

  const retry = useCallback(async () => {
    setBusy(true); setError(false);
    const res = await fetch('/api/payments/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderId: v.orderId }) });
    if (res.ok) setV(await res.json()); else setError(true);
    setBusy(false);
  }, [v.orderId]);

  const due = v.dueAt ? new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'pt-AO', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Luanda' }).format(new Date(v.dueAt)) : '—';
  const failed = v.paymentStatus === 'failed' || v.paymentStatus === 'expired' || v.paymentStatus === 'none';

  return (
    <section className="card flex flex-col items-center gap-5 p-8 text-center" aria-live="polite">
      <h1 className="text-2xl font-semibold">{t('title', { number: v.orderNumber })}</h1>

      {v.orderStatus === 'paid' || v.orderStatus === 'delivered' ? (
        <>
          <span className="flex size-16 items-center justify-center rounded-full bg-ei-green text-white" aria-hidden="true"><IconCheck className="size-9" /></span>
          <p className="text-xl font-semibold">{t('paid')}</p>
          <p className="text-neutral-600">{t('paidD')}</p>
          <Link href="/pedidos" className="btn-primary">{t('myOrders')}</Link>
        </>
      ) : v.orderStatus === 'expired' || v.orderStatus === 'cancelled' ? (
        <>
          <p className="text-lg font-semibold">{t('expired')}</p>
          <Link href="/" className="btn-soft">Ei</Link>
        </>
      ) : v.method === 'reference' && v.reference ? (
        <>
          <p className="text-lg font-semibold">{t('refTitle')}</p>
          <dl className="grid w-full max-w-md grid-cols-2 gap-x-6 gap-y-3 rounded-lg border border-neutral-200 p-5 text-left">
            <dt className="text-neutral-600">{t('entity')}</dt><dd className="font-mono text-xl font-semibold">{v.entity ?? '—'}</dd>
            <dt className="text-neutral-600">{t('reference')}</dt><dd className="font-mono text-xl font-semibold">{v.reference.replace(/(\d{3})(?=\d)/g, '$1 ')}</dd>
            <dt className="text-neutral-600">{t('amount')}</dt><dd className="text-xl font-semibold">{kz(v.totalKz)}</dd>
            <dt className="text-neutral-600">{t('due')}</dt><dd>{due}</dd>
          </dl>
          <p className="max-w-md text-[13px] text-neutral-600">{t('refHelp')}</p>
          <p className="text-sm text-neutral-500">{t('checking')}</p>
        </>
      ) : v.method === 'gpo' && v.paymentStatus === 'pending' ? (
        <>
          <span className="flex size-16 items-center justify-center rounded-2xl bg-orange-600 text-sm font-bold text-white">MCX</span>
          <p className="text-lg font-semibold">{t('gpoWait')}</p>
          <p className="max-w-md text-neutral-600">{t('gpoWaitD', { amount: kz(v.totalKz), phone: v.phone ?? '' })}</p>
          <p className="text-sm text-neutral-500">{t('checking')}</p>
          <button onClick={retry} disabled={busy} className="btn-soft">{t('gpoResend')}</button>
        </>
      ) : failed ? (
        <>
          <p className="text-lg font-semibold">{t('failed')}</p>
          <button onClick={retry} disabled={busy} className="btn-primary">{t('retry')}</button>
        </>
      ) : (
        <p className="text-sm text-neutral-500">{t('checking')}</p>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{t('gatewayError')}</p>}
    </section>
  );
}
