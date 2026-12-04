import { NextResponse } from 'next/server';
import { paymentView } from '@/lib/payments';
import { clientForRequest } from '@/lib/supabase/request';

export const dynamic = 'force-dynamic';

// GET — payment status for polling (web payment page and mobile app).
export async function GET(request: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  try {
    const supabase = await clientForRequest(request);
    return NextResponse.json(await paymentView(supabase, orderId), { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    const msg = (e as Error).message;
    return NextResponse.json({ error: msg }, { status: msg === 'not_authenticated' ? 401 : 404 });
  }
}
