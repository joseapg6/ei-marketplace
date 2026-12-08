'use client';

import { useRef, useState } from 'react';
import { Link } from '@/i18n/routing';

export type CarouselCard = { slug: string; name: string; icon: string; href: string };

/** Categories carousel: pages of 12 cards (4 × 3 on desktop), dots and arrows, swipe on touch screens. */
export function CategoryCarousel({ title, allLabel, pages, prevLabel, nextLabel }: { title: string; allLabel: string; pages: CarouselCard[][]; prevLabel: string; nextLabel: string }) {
  const track = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const go = (i: number) => {
    const el = track.current;
    if (!el) return;
    const n = Math.max(0, Math.min(pages.length - 1, i));
    el.scrollTo({ left: n * el.clientWidth, behavior: 'smooth' });
  };
  const onScroll = () => {
    const el = track.current;
    if (el) setPage(Math.round(el.scrollLeft / el.clientWidth));
  };
  const arrow = 'absolute top-1/2 z-10 hidden size-16 -translate-y-1/2 items-center justify-center rounded-full bg-white text-ei-blue shadow-[0_2px_8px_rgba(0,0,0,0.15)] md:flex';

  return (
    <section className="card relative mx-auto flex w-[calc(100%-48px)] max-w-[1200px] flex-col gap-4 px-6 pb-6 pt-5" aria-roledescription="carousel" aria-label={title}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-5">
          <h2 className="text-[22px] font-semibold">{title}</h2>
          <Link href="/categorias" className="text-sm font-semibold">{allLabel}</Link>
        </div>
        <div className="flex gap-1.5" role="tablist">
          {pages.map((_, i) => (
            <button key={i} role="tab" aria-selected={page === i} aria-label={`${i + 1}/${pages.length}`} onClick={() => go(i)} className={`size-2 rounded-full ${page === i ? 'bg-ei-blue' : 'bg-neutral-300'}`} />
          ))}
        </div>
      </div>

      {page > 0 && <button type="button" aria-label={prevLabel} onClick={() => go(page - 1)} className={`${arrow} -left-6`}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>}
      {page < pages.length - 1 && <button type="button" aria-label={nextLabel} onClick={() => go(page + 1)} className={`${arrow} -right-6`}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>}

      <div ref={track} onScroll={onScroll} className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {pages.map((cards, i) => (
          <div key={i} className="grid w-full shrink-0 snap-start grid-cols-2 gap-3 md:grid-cols-4 md:gap-6" aria-roledescription="slide" aria-label={`${i + 1}/${pages.length}`}>
            {cards.map((c, k) => (
              <Link key={`${c.slug}-${k}`} href={c.href} className="flex min-h-[96px] items-stretch overflow-hidden rounded-md border border-neutral-200 bg-white text-ei-ink no-underline hover:shadow-md md:min-h-[124px]">
                <span className="flex w-[40%] shrink-0 items-center justify-center bg-neutral-100 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={c.icon} alt="" loading="lazy" className="size-14 object-contain md:size-[72px]" />
                </span>
                <span className="flex items-center px-3 text-sm font-semibold leading-snug md:px-5 md:text-[17px]">{c.name}</span>
              </Link>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
