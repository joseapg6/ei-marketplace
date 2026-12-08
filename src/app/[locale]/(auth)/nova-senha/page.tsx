import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Header } from '@/components/Header';
import type { Locale } from '@/i18n/routing';
import { updatePassword } from '../actions';

export const metadata = { title: 'Nova senha' };

export default async function NewPasswordPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ e?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { e } = await searchParams;
  const t = await getTranslations('auth2');
  return (
    <>
      <Header variant="simple" />
      <main className="mx-auto flex w-full max-w-[460px] flex-col gap-4 px-6 pb-14 pt-10">
        <h1 className="text-[28px] font-semibold">{t('newTitle')}</h1>
        <form action={updatePassword} className="card flex flex-col gap-4 p-7">
          {e && <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{t('error')}</p>}
          <label className="field">{t('newPassword')}<input name="password" type="password" autoComplete="new-password" minLength={8} required /></label>
          <button className="btn-primary">{t('save')}</button>
        </form>
      </main>
    </>
  );
}
