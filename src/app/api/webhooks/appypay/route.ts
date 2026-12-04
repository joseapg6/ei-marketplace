import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { appypayMock, getCharge, type ChargeResult } from '@/lib/appypay';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

/**
 * AppyPay charges webhook. Register in the AppyPay portal as:
 *   https://<domain>/api/webhooks/appypay?token=<APPYPAY_WEBHOOK_SECRET>
 * The payload is not signed, so: (1) secret token in the URL, (2) idempotent event log,
 * (3) the charge is read back from AppyPay before the order is marked paid, (4) the DB checks the amount.
 */
type Payload = { id?: string; merchantTransactionId?: string; amount?: number; responseStatus?: { successful?: boolean; status?: string; message?: string } };

function validToken(given: string | null): boolean {
  const secret = process.env.APPYPAY_WEBHOOK_SECRET ?? '';
  if (!secret || !given) return false;
  const a = Buffer.from(given), b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (!validToken(new URL(request.url).searchParams.get('token'))) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const payload = (await request.json().catch(() => null)) as Payload | null;
  if (!payload?.id || !payload.merchantTransactionId || !payload.responseStatus?.status) {
    return NextResponse.json({ error: 'invalid_payload' }, { status: 400 });
  }

  const admin = createAdminClient();
  const eventId = `${payload.id}:${payload.responseStatus.status}`;
  const { data: event, error: insertError } = await admin.from('payment_events')
    .upsert({ provider_event_id: eventId, merchant_tx_id: payload.merchantTransactionId, payload }, { onConflict: 'provider,provider_event_id', ignoreDuplicates: true })
    .select('id').maybeSingle();
  if (insertError) return NextResponse.json({ error: 'log_failed' }, { status: 500 });
  if (!event) return NextResponse.json({ ok: true, duplicate: true }); // already received

  try {
    // Trust AppyPay's own record, not the incoming body.
    let charge: Pick<ChargeResult, 'status' | 'successful' | 'amount' | 'message'>;
    if (appypayMock) {
      charge = { status: payload.responseStatus.status as ChargeResult['status'], successful: Boolean(payload.responseStatus.successful), amount: payload.amount, message: payload.responseStatus.message };
    } else {
      const c = await getCharge(payload.id);
      charge = { ...c, amount: c.amount ?? payload.amount };
    }

    let result = 'ignored';
    if (charge.status === 'Success' && charge.successful) {
      const { data, error } = await admin.rpc('payment_succeeded', {
        p_merchant_tx_id: payload.merchantTransactionId, p_amount_kz: charge.amount, p_provider_charge_id: payload.id, p_raw: payload,
      });
      if (error) throw error;
      result = String(data);
    } else if (charge.status === 'Failed') {
      const { data, error } = await admin.rpc('payment_failed', {
        p_merchant_tx_id: payload.merchantTransactionId, p_status: 'failed', p_reason: charge.message ?? 'failed', p_raw: payload,
      });
      if (error) throw error;
      result = String(data);
    }
    await admin.from('payment_events').update({ processed_at: new Date().toISOString(), error: result === 'ok' || result === 'ignored' || result === 'already_processed' ? null : result }).eq('id', event.id);
    if (result.startsWith('paid_but_order_') || result === 'amount_mismatch') {
      console.warn('[appypay] payment needs manual review', { merchantTxId: payload.merchantTransactionId, result });
    }
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    // Remove the log entry so AppyPay's retry is processed again.
    await admin.from('payment_events').delete().eq('id', event.id);
    console.error('[appypay] webhook processing failed', { merchantTxId: payload.merchantTransactionId, error: (e as Error).message });
    return NextResponse.json({ error: 'processing_failed' }, { status: 500 });
  }
}
