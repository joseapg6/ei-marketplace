import 'server-only';
import { randomBytes } from 'node:crypto';

/**
 * AppyPay Payment Gateway client (API v2.0).
 * Docs: https://appypay.stoplight.io/docs/appypay-payment-gateway
 *  - Auth: OAuth2 client credentials (Azure AD), token valid 1 h.
 *  - POST {base}/charges  — GPO (Multicaixa Express push) and REF (reference).
 *  - Async requests: Accept: application/vnd.appypay.asyncapi+json → HTTP 202 + webhook.
 *  - merchantTransactionId: 1–15 chars, ^[a-zA-Z0-9]+$
 * Set APPYPAY_MOCK=true to develop without credentials.
 */

export type ChargeStatus = 'Requested' | 'Pending' | 'Success' | 'Failed';

export type ChargeReference = { referenceNumber?: string; entity?: string; dueDate?: string };

export type ChargeResult = {
  id: string;
  status: ChargeStatus;
  successful: boolean;
  message?: string;
  amount?: number;
  merchantTransactionId?: string;
  reference?: ChargeReference | null;
  raw: unknown;
};

const env = {
  mock: process.env.APPYPAY_MOCK === 'true',
  tokenUrl: process.env.APPYPAY_TOKEN_URL ?? '',
  clientId: process.env.APPYPAY_CLIENT_ID ?? '',
  clientSecret: process.env.APPYPAY_CLIENT_SECRET ?? '',
  resource: process.env.APPYPAY_RESOURCE ?? '',
  apiBase: (process.env.APPYPAY_API_BASE ?? '').replace(/\/$/, ''), // e.g. https://gwy-api-tst.appypay.co.ao/v2.0
  gpoMethod: process.env.APPYPAY_GPO_METHOD ?? '', // e.g. GPO_xxxxxxxx-....
  refMethod: process.env.APPYPAY_REF_METHOD ?? '', // e.g. REF_xxxxxxxx-....
};

export const appypayMock = env.mock;

/** 15 alphanumeric chars: "EI" + base36 time + random. */
export function newMerchantTxId(): string {
  const time = Date.now().toString(36).toUpperCase(); // 8 chars until ~2059
  const rand = randomBytes(8).toString('hex').toUpperCase();
  return ('EI' + time + rand).slice(0, 15);
}

let token: { value: string; exp: number } | null = null;

async function accessToken(): Promise<string> {
  if (token && token.exp - 60_000 > Date.now()) return token.value;
  if (!env.tokenUrl || !env.clientId || !env.clientSecret || !env.resource) throw new Error('AppyPay credentials are not configured');
  const res = await fetch(env.tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: env.clientId, client_secret: env.clientSecret, resource: env.resource }),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`AppyPay token error ${res.status}`);
  const json = (await res.json()) as { access_token: string; expires_in: string | number };
  token = { value: json.access_token, exp: Date.now() + Number(json.expires_in) * 1000 };
  return token.value;
}

type RawCharge = {
  id?: string;
  amount?: number;
  merchantTransactionId?: string;
  reference?: ChargeReference | null;
  responseStatus?: { successful?: boolean; status?: ChargeStatus; message?: string; reference?: ChargeReference | null };
};

function normalize(raw: RawCharge, fallbackId = ''): ChargeResult {
  const rs = raw.responseStatus ?? {};
  return {
    id: raw.id ?? fallbackId,
    status: rs.status ?? 'Requested',
    successful: Boolean(rs.successful),
    message: rs.message,
    amount: raw.amount,
    merchantTransactionId: raw.merchantTransactionId,
    reference: raw.reference ?? rs.reference ?? null,
    raw,
  };
}

/** Luanda time (UTC+1) without offset, as in the AppyPay examples: 2026-01-01T15:00:00 */
function luandaDateTime(d: Date): string {
  return new Date(d.getTime() + 3600_000).toISOString().slice(0, 19);
}

export async function createCharge(input: {
  method: 'gpo' | 'reference';
  amountKz: number;
  merchantTxId: string;
  description: string;
  phone?: string | null;     // GPO: 9XXXXXXXX or 2449XXXXXXXX
  dueDate?: Date | null;     // REF
  customer?: { name?: string; telephone?: string; email?: string };
}): Promise<ChargeResult> {
  if (env.mock) {
    return {
      id: crypto.randomUUID(),
      status: 'Pending',
      successful: true,
      message: 'mock',
      reference: input.method === 'reference'
        ? { entity: '00000', referenceNumber: String(Math.floor(100000000 + Math.random() * 899999999)), dueDate: input.dueDate ? luandaDateTime(input.dueDate) : undefined }
        : null,
      raw: { mock: true },
    };
  }

  const isGpo = input.method === 'gpo';
  const body: Record<string, unknown> = {
    amount: Number(input.amountKz.toFixed(2)),
    currency: 'AOA',
    description: input.description.replace(/[^\p{L}\p{N} ]/gu, ' ').slice(0, 60).trim() || 'Ei',
    merchantTransactionId: input.merchantTxId,
    paymentMethod: isGpo ? env.gpoMethod : env.refMethod,
  };
  if (isGpo) body.paymentInfo = { phoneNumber: (input.phone ?? '').replace(/\D/g, '') };
  else {
    if (input.dueDate) body.paymentInfo = { dueDate: luandaDateTime(input.dueDate) };
    if (input.customer?.telephone || input.customer?.email) {
      body.notify = { name: input.customer.name, telephone: input.customer.telephone, email: input.customer.email, smsNotification: Boolean(input.customer.telephone), emailNotification: Boolean(input.customer.email) };
    }
  }

  const res = await fetch(`${env.apiBase}/charges`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${await accessToken()}`,
      'Content-Type': 'application/json',
      'Accept-Language': 'pt-BR',
      // GPO waits up to 60 s for the customer: run async and get the result by webhook.
      // REF returns the reference immediately, so it runs sync.
      Accept: isGpo ? 'application/vnd.appypay.asyncapi+json' : 'application/json',
    },
    body: JSON.stringify(body),
    cache: 'no-store',
  });
  const text = await res.text();
  let json: RawCharge = {};
  try { json = text ? JSON.parse(text) : {}; } catch { /* non-JSON error body */ }
  if (!res.ok && res.status !== 202) {
    throw new Error(`AppyPay charge error ${res.status}: ${json.responseStatus?.message ?? text.slice(0, 200)}`);
  }
  const result = normalize(json);
  if (res.status === 202 && result.status === 'Requested') result.status = 'Pending';
  return result;
}

/**
 * Reads a charge back from AppyPay to confirm a webhook before trusting it (the webhook is not signed).
 * Endpoint assumed as GET {base}/charges/{id} — confirm with AppyPay (question sent by e-mail).
 */
export async function getCharge(id: string): Promise<ChargeResult> {
  if (env.mock) throw new Error('mock');
  const res = await fetch(`${env.apiBase}/charges/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${await accessToken()}`, Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`AppyPay get charge error ${res.status}`);
  return normalize((await res.json()) as RawCharge, id);
}
