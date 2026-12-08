import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { Header } from '@/components/Header';
import type { Locale } from '@/i18n/routing';
import { signIn } from '../actions';

export const metadata = { title: 'Entrar' };

export default async function LoginPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ e?: string; ok?: string; next?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const t = await getTranslations('auth');
  const t2 = await getTranslations('auth2');
  return (
    <>
      <Header variant="simple" />
      <main className="mx-auto flex w-full max-w-[460px] flex-col gap-4 px-6 pb-14 pt-10">
        <h1 className="text-[28px] font-semibold">{t('loginTitle')}</h1>
        <form action={signIn} className="card flex flex-col gap-4 p-7">
          {sp.ok === 'check' && <p role="status" className="rounded bg-[#E6F7EE] px-3 py-2 text-sm text-ei-green">{t('checkEmail')}</p>}
          {sp.ok === 'reset' && <p role="status" className="rounded bg-[#E6F7EE] px-3 py-2 text-sm text-ei-green">{t2('saved')}</p>}
          {sp.e && <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{t('error')}</p>}
          <input type="hidden" name="next" value={sp.next ?? '/'} />
          <label className="field">{t('email')}<input name="email" type="email" autoComplete="email" required /></label>
          <label className="field">{t('password')}<input name="password" type="password" autoComplete="current-password" required /></label>
          <button className="btn-primary">{t('enter')}</button>
          <Link href="/recuperar-senha" className="text-center text-sm">{t2('forgot')}</Link>
        </form>
        <p className="text-sm">{t('noAccount')} <Link href="/cadastro">{t('create')}</Link></p>
      </main>
    </>
  );
}
