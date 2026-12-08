'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from '@/i18n/routing';

export type HeroSlide = { id: string; kind: 'delivery' | 'payment' | 'sellers' | 'promo' | 'simple'; badge: string; title: string; subtitle: string; cta: string; href: string; images: string[] };
export type HeroLabels = { prev: string; next: string; pause: string; play: string; slide: string; paid: string; payWith: string; orderPaid: string; verified: string; sales: string; amount: number; store: string; home: string };

const DURATION = 7000;
const css = (v: Record<string, string | number>) => v as React.CSSProperties;

/** Home hero: up to 8 admin-managed slides, each with its own short animation.
 *  Desktop (mouse) auto-advances every 7 s, pauses on hover/focus and stops after the visitor uses the controls.
 *  Touch screens and "reduce motion" never auto-advance; slides change by swipe, dots or arrows. */
export function HeroCarousel({ slides, labels, preview = false }: { slides: HeroSlide[]; labels: HeroLabels; preview?: boolean }) {
  const [i, setI] = useState(0);
  const [auto, setAuto] = useState(false);
  const [hover, setHover] = useState(false);
  const [stopped, setStopped] = useState(false);
  const touch = useRef<number | null>(null);
  const n = slides.length;

  useEffect(() => {
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setAuto(fine && !calm && n > 1 && !preview);
  }, [n, preview]);

  const running = auto && !stopped && !hover;
  useEffect(() => {
    if (!running) return;
    const id = window.setTimeout(() => setI((x) => (x + 1) % n), DURATION);
    return () => window.clearTimeout(id);
  }, [running, i, n]);

  const go = useCallback((to: number) => { setStopped(true); setI(((to % n) + n) % n); }, [n]);
  if (n === 0) return null;

  return (
    <section
      className={`relative mx-auto w-full max-w-[1200px] ${running ? '' : 'hero-paused'}`}
      aria-roledescription="carousel" aria-label={labels.slide}
      onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)} onBlur={() => setHover(false)}
      onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { if (touch.current == null) return; const dx = e.changedTouches[0].clientX - touch.current; touch.current = null; if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1)); }}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1); }}
    >
      <div className="card relative grid overflow-hidden [grid-template-areas:'stack']">
        {slides.map((s, k) => (
          <div key={s.id} className="hero-slide flex flex-col-reverse [grid-area:stack] md:min-h-[340px] md:flex-row" data-active={k === i} aria-hidden={k !== i} role="group" aria-roledescription="slide" aria-label={`${k + 1} / ${n}`}>
            <div className="flex flex-col justify-center md:flex-[1_1_46%] gap-3 px-6 pb-14 pt-5 md:px-12 md:py-10">
              {s.badge && <span data-a="up" className="self-start rounded-full bg-ei-blue-soft px-3 py-1 text-xs font-bold text-ei-blue" style={css({ '--d': '.05s' })}>{s.badge}</span>}
              <h2 data-a="up" className="text-[28px] font-semibold leading-tight md:text-[40px]" style={css({ '--d': '.12s' })}>{s.title}</h2>
              {s.subtitle && <p data-a="up" className="max-w-[460px] text-neutral-600" style={css({ '--d': '.2s' })}>{s.subtitle}</p>}
              {s.cta && <div data-a="up" style={css({ '--d': '.28s' })} className="pt-1"><Link href={s.href} tabIndex={k === i ? 0 : -1} className="btn-primary">{s.cta}</Link></div>}
            </div>
            <div className="relative h-[200px] flex-none overflow-hidden bg-[#FFF7B8] md:h-auto md:flex-[1_1_54%]">
              <Visual s={s} labels={labels} active={k === i} />
            </div>
          </div>
        ))}

        {n > 1 && (
          <div className="absolute bottom-4 left-6 z-10 flex items-center gap-2 md:left-12">
            {slides.map((s, k) => (
              <button key={s.id} type="button" onClick={() => go(k)} aria-label={`${labels.slide} ${k + 1}`} aria-current={k === i} className={`relative h-2 overflow-hidden rounded-full transition-all ${k === i ? 'w-8 bg-neutral-300' : 'w-2 bg-neutral-300 hover:bg-neutral-400'}`}>
                {k === i && <span key={`${i}-${running}`} className={`absolute inset-0 rounded-full bg-ei-blue ${running ? 'hero-progress' : ''}`} style={css({ '--dur': `${DURATION}ms` })} />}
              </button>
            ))}
            {auto && (
              <button type="button" onClick={() => setStopped((v) => !v)} aria-label={stopped ? labels.play : labels.pause} className="ml-1 flex size-7 items-center justify-center rounded-full text-neutral-500 hover:bg-neutral-100">
                {stopped
                  ? <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
                  : <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden="true"><path d="M7 5h3v14H7zM14 5h3v14h-3z" /></svg>}
              </button>
            )}
          </div>
        )}
      </div>

      {n > 1 && (
        <>
          <button type="button" onClick={() => go(i - 1)} aria-label={labels.prev} className="absolute -left-5 top-1/2 z-10 hidden size-12 -translate-y-1/2 items-center justify-center rounded-full bg-white text-ei-blue shadow-[0_2px_8px_rgba(0,0,0,0.15)] md:flex"><svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg></button>
          <button type="button" onClick={() => go(i + 1)} aria-label={labels.next} className="absolute -right-5 top-1/2 z-10 hidden size-12 -translate-y-1/2 items-center justify-center rounded-full bg-white text-ei-blue shadow-[0_2px_8px_rgba(0,0,0,0.15)] md:flex"><svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></button>
        </>
      )}
    </section>
  );
}

function Photo({ src, className = '', style }: { src?: string; className?: string; style?: React.CSSProperties }) {
  if (!src) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" loading="lazy" decoding="async" className={`object-cover ${className}`} style={style} />;
}

function Visual({ s, labels, active }: { s: HeroSlide; labels: HeroLabels; active: boolean }) {
  if (s.kind === 'delivery') return <Delivery s={s} labels={labels} />;
  if (s.kind === 'payment') return <Payment labels={labels} active={active} />;
  if (s.kind === 'sellers') return <Sellers s={s} labels={labels} />;
  return (
    <>
      <Photo src={s.images[0]} className="absolute inset-0 size-full" />
      <div data-a="zoom" className="absolute inset-0" />
      {s.kind === 'promo' && s.badge && (
        <span data-a="stamp" className="absolute right-6 top-6 flex size-24 items-center justify-center rounded-full bg-[#E5243B] p-2 text-center text-sm font-bold leading-tight text-white shadow-lg md:size-28 md:text-base" style={css({ '--d': '.4s' })}>{s.badge}</span>
      )}
    </>
  );
}

/** Map of Luanda drawn as simple streets: a route is traced from the store to the customer's door while a moto rides along it. */
function Delivery({ s, labels }: { s: HeroSlide; labels: HeroLabels }) {
  const route = 'M70 250 C 140 250, 150 170, 230 165 S 330 95, 420 80';
  return (
    <>
      <svg viewBox="0 0 520 340" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full" aria-hidden="true">
        <g stroke="#F3E27A" strokeWidth="14" fill="none" strokeLinecap="round">
          <path d="M-20 250 H560" /><path d="M-20 165 H560" /><path d="M-20 80 H560" />
          <path d="M120 -20 V360" /><path d="M300 -20 V360" /><path d="M460 -20 V360" />
        </g>
        <path d={route} fill="none" stroke="#2D3277" strokeWidth="5" strokeLinecap="round" strokeDasharray="1 12" opacity=".25" />
        <path data-a="draw" d={route} fill="none" stroke="#3483FA" strokeWidth="5" strokeLinecap="round" style={css({ '--len': 460, '--d': '.3s', '--t': '1.8s' })} />
        <g transform="translate(70 250)"><circle r="16" fill="#2D3277" /><path d="M-7 -2 h14 v8 h-14z M-8 -2 l3 -6 h10 l3 6" fill="none" stroke="#FFE600" strokeWidth="2" strokeLinejoin="round" /></g>
        <g data-a="ride" style={css({ offsetPath: `path('${route}')`, '--d': '.3s' })}>
          <circle r="11" fill="#FFE600" stroke="#2D3277" strokeWidth="3" />
        </g>
        <g data-a="pop" style={css({ '--d': '2s', transformBox: 'fill-box', transformOrigin: 'center' })}>
          <circle cx="420" cy="80" r="18" fill="#00A650" />
          <path d="M412 81 l6 6 l10 -12" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <text x="70" y="290" textAnchor="middle" fontSize="13" fontWeight="600" fill="#2D3277">{labels.store}</text>
        <text x="420" y="120" textAnchor="middle" fontSize="13" fontWeight="600" fill="#2D3277">{labels.home}</text>
      </svg>
      <div className="absolute bottom-4 right-4 flex gap-2 md:bottom-6 md:right-6 md:gap-3">
        {s.images.slice(0, 3).map((src, k) => (
          <div key={src} data-a="pop" className="size-16 overflow-hidden rounded-lg bg-white shadow-md ring-4 ring-white md:size-24" style={css({ '--d': `${0.5 + k * 0.15}s` })}><Photo src={src} className="size-full" /></div>
        ))}
      </div>
    </>
  );
}

/** A phone receives the payment confirmation: notification drops in, the amount counts up, then a check is drawn. */
function Payment({ labels, active }: { labels: HeroLabels; active: boolean }) {
  const [amount, setAmount] = useState(0);
  useEffect(() => {
    if (!active) { setAmount(0); return; }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setAmount(labels.amount); return; }
    let raf = 0; const start = performance.now() + 500;
    const tick = (t: number) => { const p = Math.min(1, Math.max(0, (t - start) / 1200)); setAmount(Math.round(labels.amount * (1 - (1 - p) ** 3))); if (p < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, labels.amount]);
  const kz = new Intl.NumberFormat('pt-AO').format(amount).replace(/\s/g, '.');
  return (
    <div className="absolute inset-0 flex items-center justify-center md:justify-start md:pl-[16%]">
      <div className="absolute left-1/2 size-[340px] -translate-x-1/2 rounded-full bg-[#FFEE6B] md:left-[30%] md:size-[420px]" aria-hidden="true" />
      <div data-a="up" className="relative flex h-[190px] w-[120px] flex-col items-center gap-2 rounded-[22px] border-[5px] border-ei-navy bg-white px-3 pt-6 shadow-xl md:h-[280px] md:w-[170px] md:gap-3 md:pt-9" style={css({ '--d': '.1s' })}>
        <span className="absolute top-2 h-1.5 w-10 rounded-full bg-neutral-200" aria-hidden="true" />
        <span className="text-[10px] font-semibold text-neutral-500 md:text-xs">{labels.payWith}</span>
        <span className="text-lg font-bold tabular-nums text-ei-ink md:text-2xl">Kz {kz}</span>
        <svg viewBox="0 0 52 52" className="size-10 md:size-14" aria-hidden="true">
          <circle data-a="draw" cx="26" cy="26" r="23" fill="none" stroke="#00A650" strokeWidth="4" style={css({ '--len': 150, '--d': '1.7s', '--t': '.6s' })} />
          <path data-a="draw" d="M15 27 l7 7 l15 -16" fill="none" stroke="#00A650" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" style={css({ '--len': 40, '--d': '2.2s', '--t': '.35s' })} />
        </svg>
        <span data-a="up" className="text-[11px] font-semibold text-ei-green md:text-sm" style={css({ '--d': '2.4s' })}>{labels.paid}</span>
      </div>
      <div data-a="drop" className="absolute right-6 top-10 hidden w-[250px] items-center gap-2 rounded-xl bg-white px-3 py-2.5 shadow-lg md:flex lg:right-10" style={css({ '--d': '2.6s' })}>
        <span className="rounded-md bg-ei-navy px-1.5 font-['Space_Grotesk',sans-serif] text-sm font-bold text-ei-yellow">Ei</span>
        <span className="text-xs text-ei-ink md:text-[13px]">{labels.orderPaid}</span>
      </div>
    </div>
  );
}

/** Product cards fill a store grid, sales bars rise and the "verified store" seal is stamped. */
function Sellers({ s, labels }: { s: HeroSlide; labels: HeroLabels }) {
  return (
    <div className="absolute inset-0 flex items-center justify-center gap-4 p-5 md:gap-6 md:p-8">
      <div className="grid grid-cols-3 gap-2 md:gap-3">
        {s.images.slice(0, 3).map((src, k) => (
          <div key={src} data-a="pop" className="flex w-[78px] flex-col overflow-hidden rounded-lg bg-white shadow-md md:w-[118px]" style={css({ '--d': `${0.2 + k * 0.15}s` })}>
            <Photo src={src} className="aspect-square w-full" />
            <span className="m-1.5 h-1.5 w-3/4 rounded bg-neutral-200 md:m-2" /><span className="mx-1.5 mb-2 h-2 w-1/2 rounded bg-neutral-300 md:mx-2" />
          </div>
        ))}
      </div>
      <div className="hidden flex-col items-center gap-2 sm:flex">
        <svg viewBox="0 0 90 70" className="h-20 w-24" aria-hidden="true">
          {[22, 34, 30, 48, 62].map((h, k) => <rect key={k} data-a="grow" x={4 + k * 17} y={66 - h} width="12" height={h} rx="2" fill={k === 4 ? '#3483FA' : '#2D3277'} opacity={k === 4 ? 1 : 0.25} style={css({ '--d': `${0.8 + k * 0.1}s` })} />)}
        </svg>
        <span className="text-xs font-semibold text-ei-navy">{labels.sales}</span>
      </div>
      <span data-a="stamp" className="absolute right-5 top-5 flex items-center gap-1.5 rounded-full bg-ei-green px-3 py-1.5 text-xs font-bold text-white shadow-lg md:right-8 md:top-7 md:text-sm" style={css({ '--d': '1.5s' })}>
        <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>{labels.verified}
      </span>
    </div>
  );
}
