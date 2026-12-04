import 'server-only';
import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js';

// Service-role client: bypasses RLS. Only for trusted server code (payments, webhooks).
// Never import this from a client component.
let cached: SupabaseClient | null = null;

export function createAdminClient(): SupabaseClient {
  if (cached) return cached;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not configured');
  cached = createSupabaseClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return cached;
}
