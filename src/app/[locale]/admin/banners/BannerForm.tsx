'use client';

import { useActionState, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import { HeroCarousel, type HeroLabels, type HeroSlide } from '@/components/HeroCarousel';
import { saveBanner, type BannerFormState } from './actions';

export type BannerInitial = {
  id?: string; kind: HeroSlide['kind']; active: boolean; href: string; image_urls: string[];
  title_pt: string; title_zh: string; subtitle_pt: string; subtitle_zh: string; badge_pt: string; badge_zh: string; cta_pt: string; cta_zh: string;
  starts_at: string; ends_at: string;
};
const KINDS: HeroSlide['kind'][] = ['delivery', 'payment', 'sellers', 'promo', 'simple'];

/** Downscales a photo to at most 1600 px and re-encodes it as WebP, so uploads stay small (well under the 4 MB limit). */
async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) return file;
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, 'image/webp', 0.82));
  return blob ? new File([blob], file.name.replace(/\.\w+$/, '.webp'), { type: 'image/webp' }) : file;
}

export function BannerForm({ initial, labels }: { initial: BannerInitial; labels: HeroLabels }) {
  const t = useTranslations('cms.banners');
  const [state, action, pending] = useActionState<BannerFormState, FormData>(saveBanner, {});
  const [v, setV] = useState(initial);
  const [previews, setPreviews] = useState<(string | null)[]>([null, null, null]);
  const set = (k: keyof BannerInitial) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV((o) => ({ ...o, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value }));
  const urls = [0, 1, 2].map((k) => v.image_urls[k] ?? '');
  const setUrl = (k: number, url: string) => setV((o) => { const a = [0, 1, 2].map((x) => o.image_urls[x] ?? ''); a[k] = url; return { ...o, image_urls: a }; });

  const slide: HeroSlide = useMemo(() => ({
    id: 'preview', kind: v.kind, href: v.href || '/busca', badge: v.badge_pt, title: v.title_pt || t('titleF'), subtitle: v.subtitle_pt, cta: v.cta_pt,
    images: [0, 1, 2].map((k) => previews[k] || urls[k]).filter(Boolean).map((u) => (u.includes('images.unsplash.com') && !u.includes('?') ? `${u}?w=900&q=75&auto=format&fit=crop` : u)),
  }), [v, previews, urls, t]);

  async function onFile(k: number, e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target; const file = input.files?.[0];
    if (!file) return;
    const small = await shrink(file);
    const dt = new DataTransfer(); dt.items.add(small); input.files = dt.files;
    setPreviews((p) => { const a = [...p]; a[k] = URL.createObjectURL(small); return a; });
  }

  const pair = (key: 'badge' | 'title' | 'subtitle' | 'cta', label: string, max: number, area = false) => (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      {(['pt', 'zh'] as const).map((l) => {
        const k = `${key}_${l}` as keyof BannerInitial;
        const common = { name: k, value: String(v[k] ?? ''), onChange: set(k), maxLength: max, required: key === 'title' && l === 'pt' };
        return <label key={l} className="field">{label} · {t(l)}{area ? <textarea rows={2} {...common} /> : <input {...common} />}</label>;
      })}
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">{t('preview')}</h2>
        <p className="text-sm text-neutral-600">{t('previewHint')}</p>
        <div className="rounded-lg bg-gradient-to-b from-ei-yellow to-ei-bg p-4 md:px-8"><HeroCarousel key={`${v.kind}-${slide.images.join()}`} slides={[slide]} labels={labels} preview /></div>
      </section>

      <form action={action} className="card flex flex-col gap-5 p-6">
        {v.id && <input type="hidden" name="id" value={v.id} />}
        {state.error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{t(`err_${state.error}`)}</p>}

        <div className="grid grid-cols-1 gap-3 md:grid-cols-[2fr_1fr]">
          <label className="field">{t('kind')}
            <select name="kind" value={v.kind} onChange={set('kind')}>{KINDS.map((k) => <option key={k} value={k}>{t(`kind_${k}`)}</option>)}</select>
          </label>
          <label className="flex items-center gap-2 self-end pb-3 text-sm font-semibold"><input type="checkbox" name="active" checked={v.active} onChange={set('active')} className="size-4 accent-ei-blue" />{t('activeF')}</label>
        </div>

        {pair('badge', t('badge'), 30)}
        {pair('title', t('titleF'), 90)}
        {pair('subtitle', t('subtitle'), 160, true)}
        {pair('cta', t('cta'), 30)}
        <label className="field">{t('href')}<input name="href" value={v.href} onChange={set('href')} placeholder="/busca?cat=celulares" /><span className="text-xs font-normal text-neutral-500">{t('hrefHint')}</span></label>

        <fieldset className="flex min-w-0 flex-col gap-3">
          <legend className="mb-1 font-semibold">{t('images')}</legend>
          <p className="text-sm text-neutral-600">{t('imagesHint')}</p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {[0, 1, 2].map((k) => (
              <div key={k} className="flex min-w-0 flex-col gap-2 rounded-lg border border-neutral-200 p-3">
                <span className="text-sm font-semibold">{t('image', { n: k + 1 })}</span>
                <div className="relative aspect-[4/3] overflow-hidden rounded bg-neutral-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {(previews[k] || urls[k]) && <img src={previews[k] || (urls[k].includes('unsplash') ? `${urls[k]}?w=400&q=60&auto=format` : urls[k])} alt="" className="absolute inset-0 size-full object-cover" />}
                </div>
                <label className="btn-soft !min-h-9 cursor-pointer !py-1.5 text-sm">{t('upload')}<input type="file" name={`file${k + 1}`} accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => onFile(k, e)} /></label>
                <label className="field text-xs">{t('url')}<input name={`url${k + 1}`} value={urls[k]} onChange={(e) => setUrl(k, e.target.value)} placeholder="https://images.unsplash.com/photo-…" className="w-full min-w-0" /></label>
                {(previews[k] || urls[k]) && <button type="button" className="self-start text-sm text-red-700" onClick={() => { setUrl(k, ''); setPreviews((p) => { const a = [...p]; a[k] = null; return a; }); const el = document.querySelector<HTMLInputElement>(`input[name=file${k + 1}]`); if (el) el.value = ''; }}>{t('removeImg')}</button>}
              </div>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex min-w-0 flex-col gap-2">
          <legend className="mb-1 font-semibold">{t('schedule')}</legend>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <label className="field">{t('startsAt')}<input type="datetime-local" name="starts_at" value={v.starts_at} onChange={set('starts_at')} /></label>
            <label className="field">{t('endsAt')}<input type="datetime-local" name="ends_at" value={v.ends_at} onChange={set('ends_at')} /></label>
          </div>
          <p className="text-xs text-neutral-500">{t('scheduleHint')}</p>
        </fieldset>

        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={pending} className="btn-primary">{pending ? '…' : t('save')}</button>
          <Link href="/admin/banners" className="btn-soft">{t('cancel')}</Link>
        </div>
      </form>
    </div>
  );
}
