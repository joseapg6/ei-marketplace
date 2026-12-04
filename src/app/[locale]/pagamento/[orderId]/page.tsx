import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { redirect } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { paymentView } from '@/lib/payments';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';
import { PaymentStatus } from './PaymentStatus';

export const metadata = { title: 'Pagamento' };

export default async function PaymentPage({ params }: { params: Promise<{ locale: Locale; orderId: string }> }) {
  const { locale, orderId } = await params;
  setRequestLocale(locale);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: `/entrar?next=/pagamento/${orderId}`, locale });
  const view = await paymentView(supabase, orderId).catch(() => null);
  if (!view) notFound();
  return (
    <>
      <Header variant="simple" />
      <main className="mx-auto w-full max-w-[720px] px-6 pb-14 pt-8">
        <PaymentStatus initial={view} />
      </main>
    </>
  );
}
