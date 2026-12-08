import { getRequestConfig } from 'next-intl/server';
import { routing, type Locale } from './routing';
import { applyOverrides, getTextOverrides } from '@/lib/site-texts';

export default getRequestConfig(async ({ requestLocale }) => {
  let locale = await requestLocale;
  if (!locale || !routing.locales.includes(locale as Locale)) locale = routing.defaultLocale;
  const base = (await import(`../../messages/${locale}.json`)).default;
  // Texts edited by admins in /admin/textos override the defaults shipped in messages/*.json.
  const overrides = await getTextOverrides().catch(() => []);
  return {
    locale,
    messages: applyOverrides(base, overrides, locale as 'pt' | 'zh'),
    timeZone: 'Africa/Luanda',
  };
});
