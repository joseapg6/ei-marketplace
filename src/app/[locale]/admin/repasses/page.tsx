import { revalidatePath } from 'next/cache';
import { getLocale, getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link, redirect } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { kz } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';

export const metadata = { title: 'Repasses às lojas' };

type Payout = { id: string; amount_kz: number | string; status: string; iban: string; account_holder: string | null; bank_name: string | null; bank_reference: string | null; created_at: string; sellers: { store_name: string } | null };

async function createPayouts() {
  'use server';
  const supabase = await createClient();
  await supabase.rpc('admin_create_payouts');
  revalidatePath(`/${await getLocale()}/admin/repasses`);
}

async function markPaid(formData: FormData) {
  'use server';
  const supabase = await createClient();
  await supabase.rpc('admin_mark_payout_paid', { p_payout: String(formData.get('id')), p_bank_reference: String(formData.get('ref') ?? '').trim() });
  revalidatePath(`/${await getLocale()}/admin/repasses`);
}

export default async function OpsPayouts({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('ops');
  const tp = await getTranslations('payouts');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: '/entrar?next=/admin/repasses', locale });
  const { data: admin } = await supabase.from('admins').select('user_id').eq('user_id', user!.id).maybeSingle();
  if (!admin) notFound();

  const { data } = await supabase.from('payouts').select('id,amount_kz,status,iban,account_holder,bank_name,bank_reference,created_at,sellers(store_name)').order('created_at', { ascending: false }).limit(200);
  const payouts = (data ?? []) as unknown as Payout[];
  const pending = payouts.filter((p) => p.status === 'pending');
  const paid = payouts.filter((p) => p.status === 'paid');

  return (
    <>
      <Header variant="simple" />
      <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-6 pb-14 pt-6">
        <nav className="flex gap-4 text-sm font-semibold"><Link href="/admin/vendedores">Lojas</Link><Link href="/admin/pedidos">{t('orders')}</Link><Link href="/admin/repasses">{t('payouts')}</Link></nav>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold">{t('payouts')}</h1>
          <form action={createPayouts}><button className="btn-primary">{t('createPayouts')}</button></form>
        </div>
        <section className="card flex flex-col">
          <h2 className="px-5 pt-4 text-lg font-semibold">{t('pending')}</h2>
          {pending.length === 0 ? <p className="p-6 text-sm">{t('empty')}</p> : pending.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 px-5 py-4 first-of-type:border-0">
              <div className="flex flex-col text-sm"><strong>{p.sellers?.store_name} · {kz(p.amount_kz)}</strong><span className="font-mono text-xs">{p.iban} · {p.account_holder} · {p.bank_name}</span></div>
              <form action={markPaid} className="flex flex-wrap items-end gap-2">
                <input type="hidden" name="id" value={p.id} />
                <label className="field">{t('bankRef')}<input name="ref" required /></label>
                <button className="btn-primary">{t('markPaid')}</button>
              </form>
            </div>
          ))}
        </section>
        <section className="card overflow-x-auto">
          <h2 className="px-5 pt-4 text-lg font-semibold">{t('paid')}</h2>
          <table className="w-full min-w-[640px] text-sm">
            <tbody>
              {paid.map((p) => (
                <tr key={p.id} className="border-t border-neutral-100"><td className="px-5 py-3">{p.sellers?.store_name}</td><td className="px-5 py-3 font-semibold">{kz(p.amount_kz)}</td><td className="px-5 py-3">{p.bank_reference}</td><td className="px-5 py-3">{tp(`st.${p.status}`)}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      </main>
    </>
  );
}
