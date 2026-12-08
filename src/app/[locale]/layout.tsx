import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { routing, type Locale } from '@/i18n/routing';
import { Footer } from '@/components/Footer';
import '../globals.css';

export const metadata: Metadata = {
  title: { default: 'Ei — Compre e venda de tudo', template: '%s | Ei' },
  description: 'Marketplace Ei: lojas verificadas da Cidade da China e fábricas, com entrega em Luanda.',
};

// Every page reads the user session (cookies), so render on demand.
export const dynamic = 'force-dynamic';

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!routing.locales.includes(locale as Locale)) notFound();
  setRequestLocale(locale);
  const messages = await getMessages();
  return (
    <html lang={locale === 'zh' ? 'zh-Hans' : 'pt-AO'}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Noto+Sans+SC:wght@400;600&family=Space+Grotesk:wght@700&display=swap" rel="stylesheet" />
      </head>
      <body className="flex min-h-screen flex-col">
        <NextIntlClientProvider messages={messages}>
          {children}
          <Footer />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
