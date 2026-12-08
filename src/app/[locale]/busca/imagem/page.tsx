import { setRequestLocale } from 'next-intl/server';
import { Header } from '@/components/Header';
import type { Locale } from '@/i18n/routing';
import { ImageSearch } from './ImageSearch';

export const metadata = { title: 'Busca por imagem' };

export default async function ImageSearchPage({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ app?: string }> }) {
  const { locale } = await params;
  const { app } = await searchParams;
  setRequestLocale(locale);
  const inApp = app === '1';
  return (
    <>
      {!inApp && <Header />}
      <main className={`mx-auto w-full max-w-[1200px] ${inApp ? 'px-3 py-3' : 'px-6 pb-14 pt-6'}`}>
        <ImageSearch inApp={inApp} />
      </main>
    </>
  );
}
