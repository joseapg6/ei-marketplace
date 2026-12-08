'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from '@/i18n/routing';
import { kz } from '@/lib/format';
import { embedImage, SEARCH_KEY } from '@/lib/visual-search';

type Result = { id: string; title: string; price: number; oldPrice: number | null; image: string; bulky: boolean; similarity: number };
type Phase = 'idle' | 'model' | 'analyzing' | 'searching' | 'done' | 'error';

declare global { interface Window { ReactNativeWebView?: { postMessage: (m: string) => void } } }

export function ImageSearch({ inApp }: { inApp: boolean }) {
  const t = useTranslations('imageSearch');
  const tc = useTranslations('common');
  const locale = useLocale();
  const [photo, setPhoto] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [results, setResults] = useState<Result[]>([]);
  const pick = useRef<HTMLInputElement>(null);
  const cam = useRef<HTMLInputElement>(null);

  const run = useCallback(async (dataUrl: string) => {
    setPhoto(dataUrl); setResults([]); setPhase('model');
    try {
      const blob = await (await fetch(dataUrl)).blob();
      const timer = setTimeout(() => setPhase((p) => (p === 'model' ? 'analyzing' : p)), 1500);
      const embedding = await embedImage(blob);
      clearTimeout(timer);
      setPhase('searching');
      const res = await fetch('/api/search/image', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ embedding, locale }) });
      if (!res.ok) throw new Error(String(res.status));
      setResults(((await res.json()) as { results: Result[] }).results);
      setPhase('done');
    } catch (e) {
      console.error('[image-search]', e);
      setPhase('error');
    }
  }, [locale]);

  // Photo chosen from the header camera button.
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(SEARCH_KEY);
      if (saved) { sessionStorage.removeItem(SEARCH_KEY); run(saved); }
    } catch { /* no storage */ }
  }, [run]);

  // Mobile app: the native screen sends the photo as a data URL.
  useEffect(() => {
    if (!inApp) return;
    const onMsg = (e: MessageEvent) => {
      try {
        const m = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
        if (m?.type === 'image' && typeof m.dataUrl === 'string') run(m.dataUrl);
      } catch { /* ignore */ }
    };
    window.addEventListener('message', onMsg);
    document.addEventListener('message', onMsg as unknown as EventListener);
    window.ReactNativeWebView?.postMessage(JSON.stringify({ type: 'ready' }));
    return () => { window.removeEventListener('message', onMsg); document.removeEventListener('message', onMsg as unknown as EventListener); };
  }, [inApp, run]);

  const onFile = (f: File | undefined) => {
    if (!f || !f.type.startsWith('image/')) return;
    const r = new FileReader();
    r.onload = () => run(String(r.result));
    r.readAsDataURL(f);
  };
  const openProduct = (id: string) => (e: React.MouseEvent) => {
    if (inApp && window.ReactNativeWebView) { e.preventDefault(); window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'product', id })); }
  };
  const busy = phase === 'model' || phase === 'analyzing' || phase === 'searching';
  const status = phase === 'model' ? t('loadingModel') : phase === 'analyzing' ? t('analyzing') : phase === 'searching' ? t('searching') : '';

  return (
    <div className="flex flex-col gap-5">
      <section className="card flex flex-wrap items-center gap-5 p-5">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt={t('yourPhoto')} className="size-28 rounded-lg border border-neutral-200 object-cover" />
        ) : (
          <span className="flex size-28 items-center justify-center rounded-lg bg-neutral-100 text-neutral-400" aria-hidden="true">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
          </span>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          {!inApp && <h1 className="text-2xl font-semibold">{t('title')}</h1>}
          <p className="text-sm text-neutral-600">{t('intro')}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => pick.current?.click()} disabled={busy} className="btn-primary">{photo ? t('another') : t('choose')}</button>
            <button type="button" onClick={() => cam.current?.click()} disabled={busy} className="btn-soft">{t('camera')}</button>
          </div>
          <span className="text-xs text-neutral-500">{t('tips')}</span>
          <input ref={pick} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => onFile(e.target.files?.[0])} />
          <input ref={cam} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => onFile(e.target.files?.[0])} />
        </div>
      </section>

      <div aria-live="polite" className="flex flex-col gap-3">
        {busy && (
          <p className="flex items-center gap-3 text-sm text-neutral-600">
            <span className="size-4 animate-spin rounded-full border-2 border-ei-blue border-t-transparent" aria-hidden="true" />{status}
          </p>
        )}
        {phase === 'error' && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{t('error')}</p>}
        {phase === 'done' && <h2 className="text-lg font-semibold">{t('results', { count: results.length })}</h2>}
        {phase === 'done' && results.length === 0 && (
          <p className="card p-6 text-sm text-neutral-600">{t('empty')} {!inApp && <Link href="/busca" className="font-semibold">{t('textSearch')}</Link>}</p>
        )}
      </div>

      {results.length > 0 && (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-4">
          {results.map((p) => (
            <li key={p.id}>
              <Link href={`/produto/${p.id}`} onClick={openProduct(p.id)} className="card flex h-full flex-col overflow-hidden text-ei-ink no-underline hover:shadow-md">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.image} alt={p.title} className="aspect-square w-full bg-neutral-100 object-cover" loading="lazy" />
                <span className="flex flex-col gap-1 px-4 pb-4 pt-3">
                  <span className="self-start rounded bg-[#E3EDFB] px-1.5 py-0.5 text-xs font-semibold text-ei-blue">{t('match', { pct: Math.round(p.similarity * 100) })}</span>
                  <span className="line-clamp-2 text-sm leading-snug">{p.title}</span>
                  {p.oldPrice && p.oldPrice > p.price && <span className="text-xs text-neutral-500 line-through">{kz(p.oldPrice)}</span>}
                  <span className="text-[22px]">{kz(p.price)}</span>
                  <span className="text-xs text-neutral-600">{p.bulky ? tc('shipCar') : tc('shipMoto')}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
