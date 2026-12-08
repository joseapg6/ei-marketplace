'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useRef } from 'react';
import { useRouter } from '@/i18n/routing';
import { preloadVisualSearch, SEARCH_KEY } from '@/lib/visual-search';

/** Camera button inside the search bar: pick or take a photo, then open the visual search results. */
export function ImageSearchButton() {
  const t = useTranslations('header');
  const locale = useLocale();
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);

  const onFile = (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      try { sessionStorage.setItem(SEARCH_KEY, String(reader.result)); } catch { /* storage full: page will ask again */ }
      router.push('/busca/imagem', { locale });
    };
    reader.readAsDataURL(file);
  };

  return (
    <>
      <button
        type="button"
        aria-label={t('photoSearch')}
        title={t('photoSearch')}
        onClick={() => input.current?.click()}
        onMouseEnter={preloadVisualSearch}
        onFocus={preloadVisualSearch}
        className="flex w-12 items-center justify-center border-l border-neutral-200 text-neutral-700 hover:text-ei-blue"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>
      </button>
      <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => onFile(e.target.files?.[0])} />
    </>
  );
}
