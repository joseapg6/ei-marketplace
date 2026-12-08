import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { AdminNav } from '@/components/AdminNav';
import { requireAdmin } from '@/lib/admin';
import { BANNER_COLUMNS, bannerState, type BannerRow } from '@/lib/banners';
import type { Locale } from '@/i18n/routing';
import { deleteBanner, moveBanner, toggleBanner } from './actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Banners e promoções' };

const STATE_STYLE = { live: 'bg-green-50 text-green-800', off: 'bg-neutral-100 text-neutral-600', scheduled: 'bg-ei-blue-soft text-ei-blue', ended: 'bg-amber-50 text-amber-800' };
const fmt = (iso: string | null, locale: string) => (iso ? new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'pt-AO', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Luanda' }).format(new Date(iso)) : '');

export default async function BannersAdmin({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ saved?: string; del?: string }> }) {
  const { locale } = await params;
  const { saved, del } = await searchParams;
  setRequestLocale(locale);
  const { supabase } = await requireAdmin(locale, '/admin/banners');
  const t = await getTranslations('cms.banners');
  const { data } = await supabase.from('banners').select(BANNER_COLUMNS).order('position').order('created_at');
  const list = (data ?? []) as BannerRow[];
  const small = '!min-h-9 !px-3 !py-1 text-[13px]';

  return (
    <>
      <Header variant="simple" />
      <main className="mx-auto flex w-full max-w-[1100px] flex-col gap-5 px-6 pb-14 pt-6">
        <AdminNav current="banners" />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h1 className="text-2xl font-semibold">{t('title')}</h1><p className="text-neutral-600">{t('sub')}</p></div>
          <Link href="/admin/banners/novo" className="btn-primary">{t('new')}</Link>
        </div>
        {saved && <p role="status" className="rounded-md bg-green-50 p-3 text-sm text-green-800">{t('saved')}</p>}
        {list.length === 0 && <p className="card p-8 text-center text-neutral-600">{t('empty')}</p>}
        <ol className="flex flex-col gap-3">
          {list.map((b, k) => {
            const st = bannerState(b);
            const img = b.image_urls[0];
            return (
              <li key={b.id} className="card flex flex-wrap items-center gap-4 p-4">
                <span className="w-6 text-center text-lg font-semibold text-neutral-400">{k + 1}</span>
                <span className="relative h-16 w-24 shrink-0 overflow-hidden rounded bg-[#FFF7B8]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {img && <img src={img.includes('unsplash') ? `${img}?w=200&q=60&auto=format&fit=crop` : img} alt="" className="absolute inset-0 size-full object-cover" />}
                </span>
                <div className="flex min-w-[200px] flex-1 flex-col gap-1">
                  <span className="font-semibold">{b.title_pt}</span>
                  <span className="text-sm text-neutral-600">{b.title_zh}</span>
                  <span className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                    <span className={`rounded-full px-2 py-0.5 font-semibold ${STATE_STYLE[st]}`}>{t(st)}</span>
                    {t(`kind_${b.kind}`)}
                    {(b.starts_at || b.ends_at) && <span>· {fmt(b.starts_at, locale)} – {fmt(b.ends_at, locale)}</span>}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <form action={moveBanner}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="dir" value="up" /><button disabled={k === 0} className={`btn-soft ${small} disabled:opacity-40`} aria-label={t('up')}>{t('up')}</button></form>
                  <form action={moveBanner}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="dir" value="down" /><button disabled={k === list.length - 1} className={`btn-soft ${small} disabled:opacity-40`} aria-label={t('down')}>{t('down')}</button></form>
                  <form action={toggleBanner}><input type="hidden" name="id" value={b.id} /><input type="hidden" name="active" value={String(!b.active)} /><button className={`btn-soft ${small}`}>{b.active ? t('turnOff') : t('on')}</button></form>
                  <Link href={`/admin/banners/${b.id}`} className={`btn-primary ${small}`}>{t('edit')}</Link>
                  {del === b.id ? (
                    <span className="flex flex-wrap items-center gap-2 rounded-md bg-red-50 px-3 py-1.5 text-[13px] text-red-800">
                      {t('confirmDelete')}
                      <form action={deleteBanner}><input type="hidden" name="id" value={b.id} /><button className={`rounded-md bg-red-700 px-3 py-1 font-semibold text-white`}>{t('confirmYes')}</button></form>
                      <Link href="/admin/banners" className="font-semibold">{t('cancel')}</Link>
                    </span>
                  ) : (
                    <Link href={`/admin/banners?del=${b.id}`} className="px-2 text-[13px] font-semibold text-red-700">{t('delete')}</Link>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </main>
    </>
  );
}
