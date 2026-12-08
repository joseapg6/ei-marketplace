import 'server-only';
import { notFound } from 'next/navigation';
import { redirect, type Locale } from '@/i18n/routing';
import { createClient } from '@/lib/supabase/server';

/** Ensures the current user is an Ei admin; redirects to login or 404s otherwise. */
export async function requireAdmin(locale: Locale, next: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: `/entrar?next=${encodeURIComponent(next)}`, locale });
  const { data: admin } = await supabase.from('admins').select('user_id').eq('user_id', user!.id).maybeSingle();
  if (!admin) notFound();
  return { supabase, user: user! };
}
