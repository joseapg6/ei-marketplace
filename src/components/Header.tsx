import { getLocale, getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Link } from '@/i18n/routing';
import { createClient } from '@/lib/supabase/server';
import { LangSwitch } from './LangSwitch';
import { ImageSearchButton } from './ImageSearchButton';
import { signOut } from '@/app/[locale]/(auth)/actions';

export async function Header({ query = '', variant = 'full' }: { query?: string; variant?: 'full' | 'simple' }) {
  const t = await getTranslations('header');
  const locale = await getLocale();

  // Pages without search (auth, seller onboarding, admin): logo centred, as in the design.
  if (variant === 'simple') {
    return (
      <header className="bg-ei-yellow px-6 py-2.5">
        <div className="mx-auto grid max-w-[1200px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4">
          <span aria-hidden="true" />
          <Link href="/" aria-label="Ei" className="no-underline">
            <span className="rounded-xl bg-ei-navy px-3 font-['Space_Grotesk',sans-serif] text-[28px] font-bold leading-[42px] tracking-tight text-ei-yellow">Ei</span>
          </Link>
          <div className="flex items-center justify-end gap-4 text-sm [&_a]:text-ei-ink">
            <Link href="/busca">{t('help')}</Link>
            <Suspense><LangSwitch /></Suspense>
          </div>
        </div>
      </header>
    );
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  let cartCount = 0;
  let unread = 0;
  let isAdmin = false;
  if (user) {
    const [{ data }, { count }] = await Promise.all([
      supabase.from('cart_items').select('qty'),
      supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null),
    ]);
    cartCount = (data ?? []).reduce((a, r) => a + (r.qty as number), 0);
    unread = count ?? 0;
    const { data: adm } = await supabase.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
    isAdmin = !!adm;
  }

  return (
    <header className="bg-ei-yellow px-6 pb-2 pt-2.5">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-2">
        <div className="flex flex-wrap items-center gap-5">
          <Link href="/" aria-label="Ei" className="no-underline">
            <span className="rounded-xl bg-ei-navy px-3 font-['Space_Grotesk',sans-serif] text-[28px] font-bold leading-[42px] tracking-tight text-ei-yellow">Ei</span>
          </Link>
          <form action={`/${locale}/busca`} role="search" className="flex min-h-10 flex-[1_1_420px] overflow-hidden rounded bg-white shadow-sm">
            <label htmlFor="q" className="sr-only">{t('search')}</label>
            <input id="q" name="q" defaultValue={query} placeholder={t('search')} className="min-w-0 flex-1 px-3.5 text-[15px] outline-none" />
            <ImageSearchButton />
            <button type="submit" aria-label={t('searchBtn')} className="flex w-12 items-center justify-center border-l border-neutral-200 text-neutral-500">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
            </button>
          </form>
          <Suspense><LangSwitch /></Suspense>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm [&_a]:text-ei-ink">
          <span className="flex flex-col leading-tight"><span className="text-xs text-neutral-600">{t('sendTo')}</span><span>Luanda</span></span>
          <nav aria-label="Menu" className="flex flex-wrap gap-4">
            <Link href="/categorias">{t('cats')}</Link>
            <Link href="/busca?sort=low">{t('deals')}</Link>
            <Link href="/vender">{t('sell')}</Link>
            <Link href="/busca">{t('help')}</Link>
          </nav>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {user ? (
              <>
                {isAdmin && <Link href="/admin" className="font-semibold">{t('admin')}</Link>}
                <Link href="/conta">{t('account')}</Link>
                <Link href="/pedidos">{t('orders')}</Link>
                <Link href="/favoritos">{t('favorites')}</Link>
                <Link href="/vender/anuncios">{t('myListings')}</Link>
                <form action={signOut}><button type="submit" className="text-sm text-ei-ink">{t('logout')}</button></form>
              </>
            ) : (
              <>
                <Link href="/cadastro">{t('signup')}</Link>
                <Link href="/entrar">{t('login')}</Link>
              </>
            )}
            {user && (
              <Link href="/notificacoes" aria-label={`${t('notif')} (${unread})`} className="relative flex items-center">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 8a6 6 0 0112 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.9 1.9 0 003.4 0" /></svg>
                {unread > 0 && <span className="absolute -right-2 -top-1.5 rounded-full bg-[#E5243B] px-1.5 text-[11px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
              </Link>
            )}
            <Link href="/carrinho" aria-label={`${t('cart')} (${cartCount})`} className="flex items-center gap-0.5">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 4h2l2.4 11h11L21 7H6.2" /><circle cx="9" cy="20" r="1.5" /><circle cx="18" cy="20" r="1.5" /></svg>
              {cartCount > 0 && <span className="rounded-full bg-ei-blue px-1.5 text-xs font-bold text-white">{cartCount}</span>}
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
