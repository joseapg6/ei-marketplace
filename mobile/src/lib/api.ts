import { supabase } from './supabase';

// Payments go through the Next.js server (AppyPay secrets never ship in the app).
const API = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '');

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

async function authHeaders(): Promise<Record<string, string>> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export async function startPayment(orderId: string): Promise<PaymentView> {
  const res = await fetch(`${API}/api/payments/start`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
    body: JSON.stringify({ orderId }),
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? 'payment_failed');
  return res.json();
}

export async function paymentStatus(orderId: string): Promise<PaymentView> {
  const res = await fetch(`${API}/api/payments/${orderId}`, { headers: await authHeaders() });
  if (!res.ok) throw new Error('status_failed');
  return res.json();
}
