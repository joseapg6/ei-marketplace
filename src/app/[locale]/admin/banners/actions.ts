'use server';

import { revalidatePath } from 'next/cache';
import { getLocale } from 'next-intl/server';
import { redirect, type Locale } from '@/i18n/routing';
import { requireAdmin } from '@/lib/admin';
import { BANNER_KINDS } from '@/lib/banners';

export type BannerFormState = { error?: 'title' | 'href' | 'dates' | 'image' | 'save'; ok?: boolean };

const EXTERNAL = /^https:\/\/(images\.unsplash\.com|images\.pexels\.com|upload\.wikimedia\.org)\/\S+$/;
const MIME: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const str = (f: FormData, k: string, max: number) => String(f.get(k) ?? '').trim().slice(0, max);
/** datetime-local value typed in Luanda time (UTC+1, no DST) → ISO string. */
const luanda = (v: string) => (v ? new Date(`${v}:00+01:00`).toISOString() : null);

function refresh(locale: string) {
  revalidatePath(`/${locale}/admin/banners`);
  revalidatePath('/pt'); revalidatePath('/zh');
}

export async function saveBanner(_prev: BannerFormState, f: FormData): Promise<BannerFormState> {
  const locale = (await getLocale()) as Locale;
  const id = str(f, 'id', 40) || null;
  const { supabase } = await requireAdmin(locale, '/admin/banners');

  const title_pt = str(f, 'title_pt', 90);
  if (!title_pt) return { error: 'title' };
  const href = str(f, 'href', 300) || '/busca';
  if (!/^\/[A-Za-z0-9/_?=&%.-]*$/.test(href)) return { error: 'href' };
  const starts_at = luanda(str(f, 'starts_at', 20));
  const ends_at = luanda(str(f, 'ends_at', 20));
  if (starts_at && ends_at && ends_at <= starts_at) return { error: 'dates' };
  const kind = BANNER_KINDS.includes(str(f, 'kind', 20) as never) ? str(f, 'kind', 20) : 'simple';

  const image_urls: string[] = [];
  for (const n of [1, 2, 3]) {
    const file = f.get(`file${n}`);
    if (file instanceof File && file.size > 0) {
      const ext = MIME[file.type];
      if (!ext || file.size > 4 * 1024 * 1024) return { error: 'image' };
      const path = `banners/${crypto.randomUUID()}.${ext}`;
      const { error } = await supabase.storage.from('site-assets').upload(path, file, { contentType: file.type, cacheControl: '31536000' });
      if (error) return { error: 'image' };
      image_urls.push(supabase.storage.from('site-assets').getPublicUrl(path).data.publicUrl);
      continue;
    }
    const url = str(f, `url${n}`, 500);
    if (!url) continue;
    const ownBucket = url.startsWith(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/site-assets/`);
    if (!ownBucket && !EXTERNAL.test(url)) return { error: 'image' };
    image_urls.push(url.replace(/\?.*$/, ''));
  }

  const row = {
    kind, href, image_urls, starts_at, ends_at, title_pt,
    active: f.get('active') === 'on',
    title_zh: str(f, 'title_zh', 90), subtitle_pt: str(f, 'subtitle_pt', 160), subtitle_zh: str(f, 'subtitle_zh', 160),
    badge_pt: str(f, 'badge_pt', 30), badge_zh: str(f, 'badge_zh', 30), cta_pt: str(f, 'cta_pt', 30), cta_zh: str(f, 'cta_zh', 30),
  };

  if (id) {
    const { error } = await supabase.from('banners').update(row).eq('id', id);
    if (error) return { error: 'save' };
  } else {
    const { data: last } = await supabase.from('banners').select('position').order('position', { ascending: false }).limit(1).maybeSingle();
    const { error } = await supabase.from('banners').insert({ ...row, position: (last?.position ?? 0) + 1 });
    if (error) return { error: 'save' };
  }
  refresh(locale);
  redirect({ href: '/admin/banners?saved=1', locale });
  return { ok: true };
}

export async function deleteBanner(f: FormData) {
  const locale = (await getLocale()) as Locale;
  const { supabase } = await requireAdmin(locale, '/admin/banners');
  await supabase.from('banners').delete().eq('id', String(f.get('id')));
  refresh(locale);
  redirect({ href: '/admin/banners', locale });
}

export async function toggleBanner(f: FormData) {
  const locale = (await getLocale()) as Locale;
  const { supabase } = await requireAdmin(locale, '/admin/banners');
  await supabase.from('banners').update({ active: f.get('active') === 'true' }).eq('id', String(f.get('id')));
  refresh(locale);
}

/** Swaps the position of a banner with its neighbour above or below. */
export async function moveBanner(f: FormData) {
  const locale = (await getLocale()) as Locale;
  const { supabase } = await requireAdmin(locale, '/admin/banners');
  const id = String(f.get('id')); const dir = f.get('dir') === 'up' ? -1 : 1;
  const { data } = await supabase.from('banners').select('id,position').order('position').order('created_at');
  const list = data ?? [];
  const k = list.findIndex((b) => b.id === id); const j = k + dir;
  if (k < 0 || j < 0 || j >= list.length) return;
  [list[k], list[j]] = [list[j], list[k]];
  await Promise.all(list.map((b, idx) => supabase.from('banners').update({ position: idx + 1 }).eq('id', b.id)));
  refresh(locale);
}
