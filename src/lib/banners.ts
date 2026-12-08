import 'server-only';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';

export const BANNER_KINDS = ['delivery', 'payment', 'sellers', 'promo', 'simple'] as const;
export type BannerKind = (typeof BANNER_KINDS)[number];

export type BannerRow = {
  id: string; position: number; active: boolean; kind: BannerKind;
  title_pt: string; title_zh: string; subtitle_pt: string; subtitle_zh: string;
  badge_pt: string; badge_zh: string; cta_pt: string; cta_zh: string;
  href: string; image_urls: string[]; starts_at: string | null; ends_at: string | null;
};

/** What the hero carousel needs, already in the visitor's language (Chinese falls back to Portuguese when empty). */
export type Slide = { id: string; kind: BannerKind; badge: string; title: string; subtitle: string; cta: string; href: string; images: string[] };

export const BANNER_COLUMNS = 'id,position,active,kind,title_pt,title_zh,subtitle_pt,subtitle_zh,badge_pt,badge_zh,cta_pt,cta_zh,href,image_urls,starts_at,ends_at';

export function toSlide(b: BannerRow, locale: Locale): Slide {
  const pick = (pt: string, zh: string) => (locale === 'zh' && zh ? zh : pt);
  return {
    id: b.id, kind: b.kind, href: b.href,
    badge: pick(b.badge_pt, b.badge_zh), title: pick(b.title_pt, b.title_zh),
    subtitle: pick(b.subtitle_pt, b.subtitle_zh), cta: pick(b.cta_pt, b.cta_zh),
    images: b.image_urls.map((u) => (u.includes('images.unsplash.com') && !u.includes('?') ? `${u}?w=900&q=75&auto=format&fit=crop` : u)),
  };
}

/** Live slides for the home page (RLS already filters by active flag and dates for visitors). */
export async function getLiveSlides(locale: Locale): Promise<Slide[]> {
  const supabase = await createClient();
  const now = Date.now();
  const { data } = await supabase.from('banners').select(BANNER_COLUMNS).eq('active', true).order('position').limit(8);
  return ((data ?? []) as BannerRow[])
    .filter((b) => (!b.starts_at || Date.parse(b.starts_at) <= now) && (!b.ends_at || Date.parse(b.ends_at) > now))
    .map((b) => toSlide(b, locale));
}

export function bannerState(b: Pick<BannerRow, 'active' | 'starts_at' | 'ends_at'>): 'live' | 'off' | 'scheduled' | 'ended' {
  const now = Date.now();
  if (!b.active) return 'off';
  if (b.ends_at && Date.parse(b.ends_at) <= now) return 'ended';
  if (b.starts_at && Date.parse(b.starts_at) > now) return 'scheduled';
  return 'live';
}
