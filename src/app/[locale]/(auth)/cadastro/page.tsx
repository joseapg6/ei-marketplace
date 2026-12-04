import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { Header } from '@/components/Header';
import type { Locale } from '@/i18n/routing';
import { signUp } from '../actions';

export const metadata = { title: 'Criar conta' };

export default async function SignupPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ e?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { e } = await searchParams;
  const t = await getTranslations('auth');
  return (
    <>
      <Header variant="simple" />
      <main className="mx-auto flex w-full max-w-[1000px] flex-wrap items-start gap-8 px-6 pb-14 pt-10">
        <div className="flex flex-[1_1_280px] flex-col gap-3">
          <h1 className="text-[28px] font-semibold leading-tight">{t('signupTitle')}</h1>
          <p className="text-neutral-600">{t('signupSub')}</p>
          <p className="text-sm">{t('haveAccount')} <Link href="/entrar">{t('enter')}</Link></p>
        </div>
        <form action={signUp} className="card flex flex-[2_1_440px] flex-col gap-4 p-7">
          {e && <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{t('error')}</p>}
          <label className="field">{t('email')}<input name="email" type="email" autoComplete="email" required /></label>
          <label className="field">{t('name')}<input name="full_name" autoComplete="name" required minLength={2} /></label>
          <label className="field">{t('phone')}<input name="phone" type="tel" autoComplete="tel" placeholder="+244 9XX XXX XXX" /></label>
          <label className="field">{t('password')}<input name="password" type="password" autoComplete="new-password" required minLength={8} /><span className="text-xs text-neutral-500">{t('passwordHelp')}</span></label>
          <label className="flex items-start gap-2.5 text-sm text-neutral-600"><input type="checkbox" name="terms" required className="mt-1 accent-ei-blue" /> {t('terms')}</label>
          <button className="btn-primary self-start">{t('create')}</button>
        </form>
      </main>
    </>
  );
}
