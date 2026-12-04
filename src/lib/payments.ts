import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createAdminClient } from './supabase/admin';
import { createCharge, newMerchantTxId } from './appypay';

export type PaymentView = {
  orderId: string;
  orderNumber: string;
  orderStatus: string;
  totalKz: number;
  method: 'gpo' | 'reference';
  paymentStatus: 'none' | 'pending' | 'success' | 'failed' | 'expired' | 'refunded' | 'amount_mismatch';
  phone: string | null;
  entity: string | null;
  reference: string | null;
  dueAt: string | null;
  failure: string | null;
};

type OrderRow = { id: string; number: string; status: string; total_kz: number | string; payment_method: 'gpo' | 'reference'; buyer_phone: string | null; buyer_id: string; expires_at: string | null };

const GPO_RESEND_AFTER_MS = 90_000; // GPO approval window is 60 s

async function loadOwnOrder(supabase: SupabaseClient, orderId: string): Promise<OrderRow> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('not_authenticated');
  const { data: order } = await supabase
    .from('orders').select('id,number,status,total_kz,payment_method,buyer_phone,buyer_id,expires_at')
    .eq('id', orderId).maybeSingle<OrderRow>();
  if (!order || order.buyer_id !== user.id) throw new Error('order_not_found');
  return order;
}

/** Starts (or reuses) the AppyPay charge for an order owned by the signed-in buyer. */
export async function startPayment(supabase: SupabaseClient, orderId: string, opts: { phone?: string } = {}): Promise<PaymentView> {
  const order = await loadOwnOrder(supabase, orderId);
  if (order.status !== 'pending_payment') return paymentView(supabase, orderId);

  const admin = createAdminClient();
  const { data: last } = await admin.from('payments').select('id,status,created_at,reference_number')
    .eq('order_id', orderId).order('created_at', { ascending: false }).limit(1).maybeSingle();

  // A reference stays valid until it expires: never issue a second one for the same order.
  if (order.payment_method === 'reference' && last?.status === 'pending' && last.reference_number) return paymentView(supabase, orderId);
  // GPO: do not spam the customer's phone.
  if (order.payment_method === 'gpo' && last?.status === 'pending' && Date.now() - new Date(last.created_at).getTime() < GPO_RESEND_AFTER_MS) return paymentView(supabase, orderId);

  const phone = order.payment_method === 'gpo' ? (opts.phone && /^9\d{8}$/.test(opts.phone) ? `+244${opts.phone}` : order.buyer_phone) : null;
  if (order.payment_method === 'gpo' && !phone) throw new Error('invalid_phone');

  if (last?.status === 'pending') {
    await admin.from('payments').update({ status: 'expired', failure_reason: 'replaced' }).eq('id', last.id);
  }

  const merchantTxId = newMerchantTxId();
  const amount = Number(order.total_kz);
  // Record first, so a fast webhook always finds the payment.
  const { data: pay, error } = await admin.from('payments').insert({
    order_id: order.id, method: order.payment_method, amount_kz: amount, merchant_tx_id: merchantTxId, phone,
  }).select('id').single();
  if (error || !pay) throw new Error('payment_insert_failed');

  try {
    const charge = await createCharge({
      method: order.payment_method,
      amountKz: amount,
      merchantTxId,
      description: `Ei pedido ${order.number}`,
      phone: phone?.replace('+', ''),
      dueDate: order.expires_at ? new Date(order.expires_at) : null,
    });
    await admin.from('payments').update({
      provider_charge_id: charge.id || null,
      reference_entity: charge.reference?.entity ?? null,
      reference_number: charge.reference?.referenceNumber ?? null,
      expires_at: order.expires_at,
      raw: charge.raw as object,
      ...(charge.status === 'Failed' ? { status: 'failed', failure_reason: charge.message ?? 'failed' } : {}),
    }).eq('id', pay.id);
    if (charge.status === 'Success' && charge.successful) {
      await admin.rpc('payment_succeeded', { p_merchant_tx_id: merchantTxId, p_amount_kz: amount, p_provider_charge_id: charge.id, p_raw: charge.raw as object });
    }
  } catch (e) {
    console.error('[appypay] charge failed', { orderId, merchantTxId, error: (e as Error).message });
    await admin.from('payments').update({ status: 'failed', failure_reason: 'gateway_error' }).eq('id', pay.id);
  }
  return paymentView(supabase, orderId);
}

/** Order + latest payment as the buyer sees it (RLS-protected read). */
export async function paymentView(supabase: SupabaseClient, orderId: string): Promise<PaymentView> {
  const order = await loadOwnOrder(supabase, orderId);
  const { data: p } = await supabase.from('payments')
    .select('status,phone,reference_entity,reference_number,expires_at,failure_reason')
    .eq('order_id', orderId).order('created_at', { ascending: false }).limit(1).maybeSingle();
  return {
    orderId: order.id,
    orderNumber: order.number,
    orderStatus: order.status,
    totalKz: Number(order.total_kz),
    method: order.payment_method,
    paymentStatus: (p?.status as PaymentView['paymentStatus']) ?? 'none',
    phone: p?.phone ?? order.buyer_phone,
    entity: p?.reference_entity ?? null,
    reference: p?.reference_number ?? null,
    dueAt: p?.expires_at ?? order.expires_at,
    failure: p?.failure_reason ?? null,
  };
}
