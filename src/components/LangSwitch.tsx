'use client';

import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/routing';
import { useSearchParams } from 'next/navigation';
import { useTransition } from 'react';

const LOCALES = [
  { code: 'pt', label: 'PT' },
  { code: 'zh', label: '中文' },
] as const;

export function LangSwitch() {
  const t = useTranslations('header');
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();

  return (
    <div role="group" translate="no" aria-label={t('lang')} className="notranslate flex shrink-0 overflow-hidden rounded-md border border-ei-ink" aria-busy={pending}>
      {LOCALES.map((l) => {
        const active = l.code === locale;
        return (
          <button
            key={l.code}
            type="button"
            aria-pressed={active}
            onClick={() =>
              startTransition(() => {
                const qs = params.toString();
                router.replace(qs ? `${pathname}?${qs}` : pathname, { locale: l.code });
              })
            }
            className={`min-h-9 min-w-11 px-2.5 text-[13px] font-semibold ${active ? 'bg-ei-ink text-white' : 'bg-white text-ei-ink'}`}
          >
            <span lang={l.code === 'zh' ? 'zh-Hans' : 'pt'}>{l.label}</span>
          </button>
        );
      })}
    </div>
  );
}
