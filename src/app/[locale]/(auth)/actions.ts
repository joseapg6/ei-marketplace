'use server';

import { headers } from 'next/headers';
import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/routing';
import { createClient } from '@/lib/supabase/server';

function safeNext(v: FormDataEntryValue | null): string {
  const s = String(v ?? '');
  return s.startsWith('/') && !s.startsWith('//') ? s : '/';
}

export async function signUp(formData: FormData) {
  const locale = await getLocale();
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  const fullName = String(formData.get('full_name') ?? '').trim().slice(0, 120);
  const phone = String(formData.get('phone') ?? '').trim().slice(0, 30);
  if (!email.includes('@') || password.length < 8 || fullName.length < 2 || formData.get('terms') !== 'on') {
    redirect({ href: '/cadastro?e=1', locale });
  }
  const origin = (await headers()).get('origin') ?? '';
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { full_name: fullName, phone, locale }, emailRedirectTo: `${origin}/api/auth/callback?next=/${locale}` },
  });
  if (error) {
    console.error('[signUp]', error.message);
    redirect({ href: '/cadastro?e=1', locale });
  }
  // With e-mail confirmation on, there is no session yet.
  redirect({ href: data!.session ? '/' : '/entrar?ok=check', locale });
}

export async function signIn(formData: FormData) {
  const locale = await getLocale();
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const password = String(formData.get('password') ?? '');
  const next = safeNext(formData.get('next'));
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect({ href: `/entrar?e=1&next=${encodeURIComponent(next)}`, locale });
  redirect({ href: next, locale });
}

export async function signOut() {
  const locale = await getLocale();
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect({ href: '/', locale });
}

export async function requestPasswordReset(formData: FormData) {
  const locale = await getLocale();
  const email = String(formData.get('email') ?? '').trim().toLowerCase();
  const origin = (await headers()).get('origin') ?? '';
  if (email.includes('@')) {
    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/api/auth/callback?next=/${locale}/nova-senha` });
    if (error) console.error('[resetPassword]', error.message);
  }
  // Same answer whether or not the account exists (no e-mail enumeration).
  redirect({ href: '/recuperar-senha?ok=1', locale });
}

export async function updatePassword(formData: FormData) {
  const locale = await getLocale();
  const password = String(formData.get('password') ?? '');
  if (password.length < 8) redirect({ href: '/nova-senha?e=1', locale });
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) { console.error('[updatePassword]', error.message); redirect({ href: '/nova-senha?e=1', locale }); }
  await supabase.auth.signOut();
  redirect({ href: '/entrar?ok=reset', locale });
}
