import { NextResponse } from 'next/server';
import { startPayment } from '@/lib/payments';
import { clientForRequest } from '@/lib/supabase/request';

export const dynamic = 'force-dynamic';

// POST { orderId, phone? } — used by the mobile app (Bearer token) and the web.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { orderId?: string; phone?: string };
  if (!body.orderId) return NextResponse.json({ error: 'orderId_required' }, { status: 400 });
  try {
    const supabase = await clientForRequest(request);
    return NextResponse.json(await startPayment(supabase, body.orderId, { phone: body.phone }));
  } catch (e) {
    const msg = (e as Error).message;
    const status = msg === 'not_authenticated' ? 401 : msg === 'order_not_found' ? 404 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
