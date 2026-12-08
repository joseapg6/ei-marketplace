'use server';

import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/routing';
import { startPayment } from '@/lib/payments';
import { createClient } from '@/lib/supabase/server';

export type CheckoutState = { error?: string };

const KNOWN = ['bulky_requires_car', 'address_incomplete', 'invalid_phone', 'pickup_single_store_only', 'cart_empty', 'item_unavailable'];

export async function placeOrder(_prev: CheckoutState, formData: FormData): Promise<CheckoutState> {
  const locale = await getLocale();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: '/entrar?next=/checkout', locale });

  const shipping = String(formData.get('shipping') ?? 'moto');
  const payment = String(formData.get('payment') ?? 'gpo');
  const phone = String(formData.get('phone') ?? '').replace(/\D/g, '').replace(/^244/, '');
  const address = {
    province: String(formData.get('province') ?? '').trim(),
    municipality: String(formData.get('municipality') ?? '').trim(),
    street: String(formData.get('street') ?? '').trim(),
    landmark: String(formData.get('landmark') ?? '').trim(),
    recipient: String(formData.get('recipient') ?? '').trim(),
  };

  const { data: orderId, error } = await supabase.rpc('create_order', {
    p_shipping: shipping, p_payment: payment, p_address: address, p_phone: payment === 'gpo' ? phone : null,
  });
  if (error || !orderId) {
    const code = KNOWN.find((k) => error?.message?.includes(k)) ?? 'generic';
    return { error: code };
  }

  if (formData.get('save_address') === 'on' && shipping !== 'pickup') {
    const { error: aErr } = await supabase.from('addresses').insert({ user_id: user!.id, ...address, landmark: address.landmark || null, phone: /^9\d{8}$/.test(phone) ? phone : null, is_default: true });
    if (aErr) console.error('[checkout.saveAddress]', aErr.message);
  }

  try {
    await startPayment(supabase, orderId as string);
  } catch (e) {
    console.error('[checkout] startPayment failed', { orderId, error: (e as Error).message });
    // The order exists; the payment page lets the buyer retry.
  }
  redirect({ href: `/pagamento/${orderId}`, locale });
  return {};
}
