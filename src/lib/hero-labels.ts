import 'server-only';
import { getTranslations } from 'next-intl/server';
import type { HeroLabels } from '@/components/HeroCarousel';

export async function getHeroLabels(): Promise<HeroLabels> {
  const t = await getTranslations('home');
  return {
    prev: t('heroPrev'), next: t('heroNext'), pause: t('heroPause'), play: t('heroPlay'), slide: t('heroLabel'),
    paid: t('heroPaid'), payWith: t('heroPayWith'), orderPaid: t('heroOrderPaid'), verified: t('heroVerified'),
    sales: t('heroSales'), store: t('heroStore'), home: t('heroHome'), amount: 19500,
  };
}
