import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { AdminNav } from '@/components/AdminNav';
import { IconArrowLeft } from '@/components/icons';
import { requireAdmin } from '@/lib/admin';
import { BANNER_COLUMNS, type BannerRow } from '@/lib/banners';
import { getHeroLabels } from '@/lib/hero-labels';
import type { Locale } from '@/i18n/routing';
import { BannerForm, type BannerInitial } from '../BannerForm';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Banner' };

/** ISO timestamp → value for <input type="datetime-local"> in Luanda time (UTC+1). */
const toLocal = (iso: string | null) => (iso ? new Date(Date.parse(iso) + 3600_000).toISOString().slice(0, 16) : '');

export default async function BannerEdit({ params }: { params: Promise<{ locale: Locale; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const { supabase } = await requireAdmin(locale, `/admin/banners/${id}`);
  const t = await getTranslations('cms.banners');
  const isNew = id === 'novo';

  let initial: BannerInitial = {
    kind: 'simple', active: true, href: '/busca', image_urls: [], starts_at: '', ends_at: '',
    title_pt: '', title_zh: '', subtitle_pt: '', subtitle_zh: '', badge_pt: '', badge_zh: '', cta_pt: 'Ver ofertas', cta_zh: '查看优惠',
  };
  if (!isNew) {
    if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
    const { data } = await supabase.from('banners').select(BANNER_COLUMNS).eq('id', id).maybeSingle();
    if (!data) notFound();
    const b = data as BannerRow;
    initial = { ...b, starts_at: toLocal(b.starts_at), ends_at: toLocal(b.ends_at) };
  }

  return (
    <>
      <Header variant="simple" />
      <main className="mx-auto flex w-full max-w-[1100px] flex-col gap-5 px-6 pb-14 pt-6">
        <AdminNav current="banners" />
        <Link href="/admin/banners" className="flex items-center gap-1 text-sm"><IconArrowLeft />{t('back')}</Link>
        <h1 className="text-2xl font-semibold">{isNew ? t('newTitle') : t('editTitle')}</h1>
        <BannerForm initial={initial} labels={await getHeroLabels()} />
      </main>
    </>
  );
}
