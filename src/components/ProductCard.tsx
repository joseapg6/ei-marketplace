import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { discountPct, installment, kz } from '@/lib/format';
import type { ProductCard as P } from '@/lib/products';

export async function ProductCard({ p }: { p: P }) {
  const t = await getTranslations('common');
  const off = discountPct(p.price, p.oldPrice);
  return (
    <Link href={`/produto/${p.id}`} className="card flex flex-col overflow-hidden text-ei-ink no-underline hover:shadow-md">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={p.image} alt={p.title} className="aspect-square w-full bg-neutral-100 object-cover" loading="lazy" />
      <span className="flex flex-col gap-1 px-4 pb-4 pt-3.5">
        <span className="line-clamp-2 text-sm leading-snug">{p.title}</span>
        {p.rating != null && <span className="text-xs text-neutral-600"><span className="text-ei-blue">★</span> {p.rating.toFixed(1)} | +{p.sold} {t('sold')}</span>}
        {off != null && <span className="text-xs text-neutral-500 line-through">{kz(p.oldPrice)}</span>}
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="text-[22px]">{kz(p.price)}</span>
          {off != null && <span className="rounded-sm bg-ei-green px-1.5 text-xs font-bold text-white">{off}% {t('off')}</span>}
        </span>
        {p.price >= 6000 && <span className="text-[13px] text-ei-green">{installment(p.price, 6)} {t('noInterest')}</span>}
        {p.freeShipping && <span className="self-start rounded bg-[#E6F7EE] px-1.5 py-0.5 text-xs font-semibold text-ei-green">{t('freeShip')}</span>}
      </span>
    </Link>
  );
}
