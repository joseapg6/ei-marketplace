import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link, redirect } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { kz } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';

export const metadata = { title: 'Repasses' };

export default async function PayoutsPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('payouts');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: '/entrar?next=/vender/repasses', locale });
  const { data: seller } = await supabase.from('sellers').select('id').eq('user_id', user!.id).maybeSingle();
  if (!seller) redirect({ href: '/vender', locale });

  const [{ data: subs }, { data: payouts }] = await Promise.all([
    supabase.from('order_sellers').select('status,net_kz,payout_id').eq('seller_id', seller!.id).in('status', ['paid', 'ready', 'collected', 'delivered']),
    supabase.from('payouts').select('id,amount_kz,status,iban,bank_reference,paid_at,created_at').eq('seller_id', seller!.id).order('created_at', { ascending: false }).limit(50),
  ]);
  const sum = (f: (s: { status: string; payout_id: string | null }) => boolean) => (subs ?? []).filter(f).reduce((a, s) => a + Number(s.net_kz), 0);
  const toReceive = sum((s) => !s.payout_id && ['collected', 'delivered'].includes(s.status));
  const inPrep = sum((s) => ['paid', 'ready'].includes(s.status));
  const received = (payouts ?? []).filter((p) => p.status === 'paid').reduce((a, p) => a + Number(p.amount_kz), 0);
  const fmt = new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'pt-AO', { dateStyle: 'medium', timeZone: 'Africa/Luanda' });
  const mask = (iban: string) => iban.replace(/\s/g, '').replace(/^(.{4}).*(.{4})$/, '$1 •••• $2');

  return (
    <>
      <Header variant="simple" />
      <main className="mx-auto flex w-full max-w-[1100px] flex-col gap-4 px-6 pb-14 pt-6">
        <nav className="flex gap-4 text-sm font-semibold"><Link href="/vender/anuncios">Anúncios</Link><Link href="/vender/vendas">Vendas</Link><Link href="/vender/repasses">{t('title')}</Link></nav>
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <p className="text-sm text-neutral-600">{t('note')}</p>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3">
          {[[t('toReceive'), toReceive], [t('inPrep'), inPrep], [t('received'), received]].map(([l, v]) => (
            <div key={l as string} className="card flex flex-col gap-1.5 p-4"><span className="text-[13px] text-neutral-600">{l}</span><span className="text-2xl font-semibold">{kz(v as number)}</span></div>
          ))}
        </div>
        <section className="card overflow-x-auto">
          <h2 className="px-5 pt-4 text-lg font-semibold">{t('history')}</h2>
          {(payouts ?? []).length === 0 ? <p className="p-6 text-sm text-neutral-600">{t('empty')}</p> : (
            <table className="w-full min-w-[640px] text-sm">
              <thead><tr className="text-left text-xs text-neutral-500"><th className="px-5 py-3">{t('date')}</th><th className="px-5 py-3">{t('amount')}</th><th className="px-5 py-3">{t('iban')}</th><th className="px-5 py-3">{t('bankRef')}</th><th className="px-5 py-3">{t('status')}</th></tr></thead>
              <tbody>
                {(payouts ?? []).map((p) => (
                  <tr key={p.id} className="border-t border-neutral-100">
                    <td className="px-5 py-3">{fmt.format(new Date(p.paid_at ?? p.created_at))}</td>
                    <td className="px-5 py-3 font-semibold">{kz(p.amount_kz)}</td>
                    <td className="px-5 py-3 font-mono">{mask(p.iban)}</td>
                    <td className="px-5 py-3">{p.bank_reference ?? '—'}</td>
                    <td className="px-5 py-3">{t(`st.${p.status}`)}</td>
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
