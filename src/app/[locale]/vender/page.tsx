import { getTranslations, setRequestLocale } from 'next-intl/server';
import { redirect } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { BANKS, PROVINCES } from '@/lib/angola';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';
import { saveSeller } from './actions';
import { SellerStatus } from './SellerStatus';

export const metadata = { title: 'Vender' };

export default async function SellerOnboarding({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ e?: string; edit?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { e, edit } = await searchParams;
  const t = await getTranslations('seller');
  const ta = await getTranslations('auth');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: '/entrar?next=/vender', locale });

  const { data: seller } = await supabase.from('sellers').select('id,kind,store_name,legal_name,province,municipality,status,review_notes').eq('user_id', user!.id).maybeSingle();
  const editable = !seller || ['draft', 'rejected'].includes(seller.status);
  if (seller && !edit && seller.status !== 'rejected') redirect({ href: seller.status === 'active' ? '/vender/anuncios' : '/vender/documentos', locale });
  const { data: priv } = seller ? await supabase.from('seller_private').select('*').eq('seller_id', seller.id).maybeSingle() : { data: null };
  const bankIsListed = priv?.bank_name ? (BANKS as readonly string[]).includes(priv.bank_name) : true;

  const kinds = [
    { k: 'individual', label: t('individual'), desc: t('kindIndividual') },
    { k: 'sole_trader', label: t('sole_trader'), desc: t('kindSole') },
    { k: 'company', label: t('company'), desc: t('kindCompany') },
  ] as const;
  const card = 'card flex flex-col gap-4 p-6';

  return (
    <>
      <Header variant="simple" />
      <main className="mx-auto flex w-full max-w-[860px] flex-col gap-5 px-6 pb-14 pt-9">
        <div>
          <h1 className="text-[28px] font-semibold">{t('onboardTitle')}</h1>
          <p className="text-neutral-600">{t('onboardSub')}</p>
        </div>
        {seller && <SellerStatus status={seller.status} notes={seller.review_notes} />}

        <form action={saveSeller} className="flex flex-col gap-4">
          <fieldset disabled={!editable} className="flex flex-col gap-4 disabled:opacity-70">
            {e && <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{ta('error')}</p>}
            <section className={card}>
              <h2 className="font-semibold">{t('kind')}</h2>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3">
                {kinds.map(({ k, label, desc }) => (
                  <label key={k} className="flex cursor-pointer flex-col gap-1 rounded-lg border border-neutral-300 p-4 has-[:checked]:border-2 has-[:checked]:border-ei-blue">
                    <span className="flex items-center gap-2 font-semibold"><input type="radio" name="kind" value={k} defaultChecked={(seller?.kind ?? 'company') === k} className="accent-ei-blue" /> {label}</span>
                    <span className="text-[13px] text-neutral-600">{desc}</span>
                  </label>
                ))}
              </div>
            </section>

            <section className={card}>
              <h2 className="font-semibold">{t('sectionBusiness')}</h2>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
                <label className="field">{t('store')} *<input name="store_name" required minLength={2} maxLength={80} defaultValue={seller?.store_name ?? ''} /></label>
                <label className="field">{t('legalName')} *<input name="legal_name" required minLength={2} maxLength={160} defaultValue={seller?.legal_name ?? ''} /></label>
                <label className="field">{t('nif')} *<input name="nif" required pattern="^([0-9]{9}[A-Za-z]{2}[0-9]{3}|[0-9]{10})$" defaultValue={priv?.nif ?? ''} /><span className="text-xs text-neutral-500">{t('nifHelp')}</span></label>
                <label className="field">{t('registryNo')}<input name="commercial_registry_no" maxLength={60} defaultValue={priv?.commercial_registry_no ?? ''} /></label>
                <label className="field">{t('legalRep')}<input name="legal_rep_name" maxLength={120} defaultValue={priv?.legal_rep_name ?? ''} /></label>
                <label className="field">{t('legalRepBi')}<input name="legal_rep_bi" pattern="^[0-9]{9}[A-Za-z]{2}[0-9]{3}$" placeholder="000000000LA000" defaultValue={priv?.legal_rep_bi ?? ''} /></label>
                <label className="field">{t('phone')} *<input name="phone" type="tel" required placeholder="+244 9XX XXX XXX" defaultValue={priv?.phone ?? ''} /></label>
                <label className="field">{t('email')}<input name="email" type="email" defaultValue={priv?.email ?? ''} /></label>
                <label className="field sm:col-span-2">{t('activity')}<input name="business_activity" maxLength={120} defaultValue={priv?.business_activity ?? ''} /></label>
              </div>
            </section>

            <section className={card}>
              <h2 className="font-semibold">{t('sectionAddress')}</h2>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
                <label className="field">{t('province')} *
                  <select name="province" required defaultValue={seller?.province ?? 'Luanda'}>
                    {PROVINCES.map((p) => <option key={p.name} value={p.name}>{p.name} ({p.capital})</option>)}
                  </select>
                </label>
                <label className="field">{t('municipality')} *<input name="municipality" required minLength={2} maxLength={80} defaultValue={seller?.municipality ?? ''} /></label>
                <label className="field sm:col-span-2">{t('address')} *<input name="address" required maxLength={200} defaultValue={priv?.address ?? ''} /></label>
              </div>
            </section>

            <section className={card}>
              <h2 className="font-semibold">{t('sectionPayout')}</h2>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
                <label className="field">{t('bank')} *
                  <select name="bank" required defaultValue={bankIsListed ? (priv?.bank_name ?? BANKS[0]) : 'Outro'}>
                    {BANKS.map((b) => <option key={b} value={b}>{b}</option>)}
                  </select>
                </label>
                <label className="field">{t('bankOther')}<input name="bank_other" maxLength={80} defaultValue={bankIsListed ? '' : (priv?.bank_name ?? '')} /></label>
                <label className="field">{t('iban')} *<input name="iban" required placeholder="AO06 XXXX XXXX XXXX XXXX XXXX X" defaultValue={priv?.iban ?? ''} /></label>
                <label className="field">{t('holder')} *<input name="holder" required maxLength={120} defaultValue={priv?.account_holder ?? ''} /><span className="text-xs text-neutral-500">{t('holderHelp')}</span></label>
              </div>
            </section>

            <label className="flex items-start gap-2.5 text-sm text-neutral-600"><input type="checkbox" name="terms" required className="mt-1 accent-ei-blue" /> {t('terms')}</label>
            <button className="btn-primary self-end">{t('saveContinue')}</button>
          </fieldset>
        </form>
      </main>
    </>
  );
}
