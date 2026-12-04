import 'server-only';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { createClient as createCookieClient } from './server';

// Route handlers serve both the web (cookie session) and the mobile app (Authorization: Bearer <jwt>).
export async function clientForRequest(request: Request) {
  const auth = request.headers.get('authorization');
  if (auth?.toLowerCase().startsWith('bearer ')) {
    return createSupabaseClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
      global: { headers: { Authorization: auth } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return createCookieClient();
}
