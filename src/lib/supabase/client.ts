'use client';
import { createBrowserClient } from '@supabase/ssr';

let cached: ReturnType<typeof createBrowserClient> | null = null;

/** Browser Supabase client (anon/publishable key). RLS and SECURITY DEFINER checks still apply. */
export function browserClient() {
  cached ??= createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
  return cached;
}
