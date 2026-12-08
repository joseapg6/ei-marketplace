import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

// E-mail links (account confirmation, password reset) land here with ?code=… (PKCE) and are exchanged for a session.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const nextParam = url.searchParams.get('next') ?? '/pt';
  const next = nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : '/pt';
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.error('[auth/callback]', error.message);
      return NextResponse.redirect(new URL(next.includes('nova-senha') ? next + '?e=1' : '/pt/entrar?e=1', url.origin));
    }
  }
  return NextResponse.redirect(new URL(next, url.origin));
}
