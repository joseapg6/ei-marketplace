import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link, redirect } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { PROVINCES } from '@/lib/angola';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';
import { createSeller } from './actions';

export const metadata = { title: 'Vender' };

export default async function SellerOnboarding({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ e?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { e } = await searchParams;
  const t = await getTranslations('seller');
  const ta = await getTranslations('auth');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: '/entrar?next=/vender', locale });
  const { data: seller } = await supabase.from('sellers').select('id').eq('user_id', user!.id).maybeSingle();

  return (
    <>
      <Header />
      <main className="mx-auto flex w-full max-w-[860px] flex-col gap-5 px-6 pb-14 pt-9">
        <div>
          <h1 className="text-[28px] font-semibold">{t('onboardTitle')}</h1>
          <p className="text-neutral-600">{t('onboardSub')}</p>
        </div>
        {seller ? (
          <div className="card flex flex-wrap items-center justify-between gap-3 p-6">
            <span>{t('already')}</span>
            <Link href="/vender/anunciar" className="btn-primary">{t('newListing')}</Link>
          </div>
        ) : (
          <form action={createSeller} className="card flex flex-col gap-5 p-7">
            {e && <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{ta('error')}</p>}
            <fieldset className="flex flex-wrap gap-3">
              <legend className="mb-2 font-semibold">{t('kind')}</legend>
              {(['individual', 'company'] as const).map((k) => (
                <label key={k} className="flex min-h-11 items-center gap-2 rounded-lg border border-neutral-300 px-4 has-[:checked]:border-2 has-[:checked]:border-ei-blue">
                  <input type="radio" name="kind" value={k} defaultChecked={k === 'company'} className="accent-ei-blue" /> {t(k)}
                </label>
              ))}
            </fieldset>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
              <label className="field">{t('store')}<input name="store_name" required minLength={2} maxLength={80} /></label>
              <label className="field">{t('nif')}<input name="nif" maxLength={30} /></label>
              <label className="field">{t('phone')}<input name="phone" type="tel" placeholder="+244 9XX XXX XXX" /></label>
              <label className="field">{t('email')}<input name="email" type="email" /></label>
              <label className="field">{t('province')}
                <select name="province" defaultValue="Luanda" required>{PROVINCES.map((p) => <option key={p}>{p}</option>)}</select>
              </label>
              <label className="field">{t('municipality')}<input name="municipality" maxLength={80} /></label>
              <label className="field sm:col-span-2">{t('address')}<input name="address" maxLength={200} /></label>
              <label className="field">{t('bank')}<input name="bank" maxLength={80} /></label>
              <label className="field">{t('iban')}<input name="iban" placeholder="AO06 XXXX XXXX XXXX XXXX XXXX X" pattern="^AO[0-9]{2}[0-9 ]{21,30}$" /></label>
              <label className="field">{t('holder')}<input name="holder" maxLength={120} /></label>
            </div>
            <label className="flex items-start gap-2.5 text-sm text-neutral-600"><input type="checkbox" name="terms" required className="mt-1 accent-ei-blue" /> {t('terms')}</label>
            <button className="btn-primary self-end">{t('create')}</button>
          </form>
        )}
      </main>
    </>
  );
}
