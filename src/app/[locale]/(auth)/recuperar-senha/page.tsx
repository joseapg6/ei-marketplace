import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Header } from '@/components/Header';
import type { Locale } from '@/i18n/routing';
import { requestPasswordReset } from '../actions';

export const metadata = { title: 'Recuperar senha' };

export default async function ResetPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ ok?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { ok } = await searchParams;
  const t = await getTranslations('auth2');
  return (
    <>
      <Header variant="simple" />
      <main className="mx-auto flex w-full max-w-[460px] flex-col gap-4 px-6 pb-14 pt-10">
        <h1 className="text-[28px] font-semibold">{t('resetTitle')}</h1>
        <form action={requestPasswordReset} className="card flex flex-col gap-4 p-7">
          {ok ? <p role="status" className="rounded bg-[#E6F7EE] px-3 py-2 text-sm text-ei-green">{t('sent')}</p> : <p className="text-sm text-neutral-600">{t('resetIntro')}</p>}
          <label className="field">{t('email')}<input name="email" type="email" autoComplete="email" required /></label>
          <button className="btn-primary">{t('send')}</button>
        </form>
      </main>
    </>
  );
}
