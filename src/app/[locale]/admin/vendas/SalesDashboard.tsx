'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { browserClient } from '@/lib/supabase/client';
import { ORDER_STATUSES, type RecentOrder, type SalesData } from '@/lib/sales-dashboard';

const POLL_MS = 10_000;

function useKz() {
  const locale = useLocale();
  return useCallback((n: number) => {
    const v = Math.round(Number(n) || 0);
    const loc = locale === 'zh' ? 'zh-CN' : 'pt-PT';
    if (v >= 1_000_000) return `Kz ${(v / 1_000_000).toLocaleString(loc, { maximumFractionDigits: 1 })}M`;
    return `Kz ${v.toLocaleString(loc)}`;
  }, [locale]);
}

/** Shared live data (polling every 10s + Supabase Realtime push on any order/payment change). */
function useLiveSales(initial: SalesData, initialRecent: RecentOrder[], paused: boolean) {
  const [data, setData] = useState(initial);
  const [recent, setRecent] = useState(initialRecent);
  const [ago, setAgo] = useState(0);
  const last = useRef(Date.now());

  const refresh = useCallback(async () => {
    const supabase = browserClient();
    const [d, r] = await Promise.all([supabase.rpc('admin_sales_dashboard'), supabase.rpc('admin_recent_orders', { p_limit: 14 })]);
    if (!d.error && d.data) { setData(d.data as SalesData); last.current = Date.now(); setAgo(0); }
    if (!r.error && r.data) setRecent(r.data as RecentOrder[]);
  }, []);

  useEffect(() => { if (paused) return; const id = setInterval(refresh, POLL_MS); return () => clearInterval(id); }, [paused, refresh]);
  useEffect(() => { const id = setInterval(() => setAgo(Math.round((Date.now() - last.current) / 1000)), 1000); return () => clearInterval(id); }, []);
  useEffect(() => {
    if (paused) return;
    const supabase = browserClient();
    let timer: ReturnType<typeof setTimeout>;
    const ping = () => { clearTimeout(timer); timer = setTimeout(refresh, 400); };
    const ch = supabase.channel('sales-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, ping)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'order_sellers' }, ping)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payments' }, ping)
      .subscribe();
    return () => { clearTimeout(timer); supabase.removeChannel(ch); };
  }, [paused, refresh]);

  return { data, recent, ago, refresh };
}

export function SalesDashboard({ initial, initialRecent, startTv = false }: { initial: SalesData; initialRecent: RecentOrder[]; startTv?: boolean }) {
  const [tv, setTv] = useState(startTv);
  const { data, recent, ago, refresh } = useLiveSales(initial, initialRecent, false);

  const enterTv = () => {
    setTv(true);
    document.documentElement.requestFullscreen?.().catch(() => {});
  };
  const exitTv = () => { setTv(false); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setTv(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (tv) return <TvWall data={data} recent={recent} ago={ago} onExit={exitTv} />;
  return <AdminView data={data} recent={recent} ago={ago} refresh={refresh} onTv={enterTv} />;
}

// ---------- admin view ----------
function AdminView({ data, recent, ago, refresh, onTv }: { data: SalesData; recent: RecentOrder[]; ago: number; refresh: () => void; onTv: () => void }) {
  const t = useTranslations('cms.sales');
  const locale = useLocale();
  const kz = useKz();
  const [paused, setPaused] = useState(false);
  const maxGmv = Math.max(1, ...data.series_14d.map((p) => Number(p.gmv)));
  const totalByStatus = ORDER_STATUSES.reduce((a, s) => a + (data.by_status[s] ?? 0), 0);
  const dayFmt = new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'pt-PT', { day: '2-digit', month: '2-digit' });
  const timeFmt = new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'pt-PT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Luanda' });

  const kpis = [
    { label: t('kpiSalesToday'), value: kz(data.today.gmv), sub: t('orders', { n: data.today.orders }), accent: true },
    { label: t('kpiRevenueToday'), value: kz(data.today.ei_revenue), sub: t('commissionShip') },
    { label: t('kpiPending'), value: kz(data.pending.value), sub: t('orders', { n: data.pending.orders }) },
    { label: t('kpiToDeliver'), value: String(data.to_deliver), sub: t('suborders', { n: data.to_deliver }) },
    { label: t('kpiPayouts'), value: kz(data.payouts_open) },
    { label: t('kpiGmv30'), value: kz(data.gmv_30d) },
    { label: t('kpiRevenue30'), value: kz(data.ei_revenue_30d) },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <LiveTag ago={ago} paused={paused} />
        <div className="flex gap-2">
          <button onClick={refresh} className="btn-soft !min-h-9 !px-4 !py-1 text-[13px]">{t('refresh')}</button>
          <button onClick={() => setPaused((p) => !p)} className="btn-soft !min-h-9 !px-4 !py-1 text-[13px]">{paused ? t('resume') : t('pause')}</button>
          <button onClick={onTv} className="btn-primary !min-h-9 !px-4 !py-1 text-[13px]">{t('tvMode')}</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {kpis.map((k) => (
          <div key={k.label} className={`flex flex-col gap-1 rounded-xl border p-4 ${k.accent ? 'border-ei-blue/30 bg-ei-blue-soft' : 'border-neutral-200 bg-white'}`}>
            <span className="text-xs font-medium text-neutral-600">{k.label}</span>
            <span className="text-xl font-semibold tabular-nums md:text-2xl">{k.value}</span>
            {k.sub && <span className="text-xs text-neutral-500">{k.sub}</span>}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.6fr_1fr]">
        <section className="card flex flex-col gap-3 p-5">
          <h2 className="font-semibold">{t('chartTitle')}</h2>
          {maxGmv <= 1 ? <p className="py-10 text-center text-sm text-neutral-500">{t('noData')}</p> : (
            <div className="flex items-end gap-1.5" style={{ height: 180 }}>
              {data.series_14d.map((p) => (
                <div key={p.day} className="group flex flex-1 flex-col items-center justify-end gap-1" title={`${dayFmt.format(new Date(p.day))}: ${kz(p.gmv)} · ${p.orders}`}>
                  <div className="w-full rounded-t bg-ei-blue transition-all" style={{ height: Math.max(2, Math.round((Number(p.gmv) / maxGmv) * 150)) }} />
                  <span className="text-[10px] text-neutral-500">{dayFmt.format(new Date(p.day))}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card flex flex-col gap-3 p-5">
          <h2 className="font-semibold">{t('status')}</h2>
          <ul className="flex flex-col gap-2">
            {ORDER_STATUSES.map((s) => {
              const n = data.by_status[s] ?? 0;
              const pct = totalByStatus ? Math.round((n / totalByStatus) * 100) : 0;
              return (
                <li key={s} className="flex flex-col gap-1">
                  <span className="flex justify-between text-sm"><span>{t(`st_${s}`)}</span><span className="font-semibold tabular-nums">{n}</span></span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-neutral-100"><span className="block h-full rounded-full bg-ei-navy" style={{ width: `${pct}%` }} /></span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="card flex flex-col gap-3 p-5">
          <h2 className="font-semibold">{t('topSellers')}</h2>
          {data.top_sellers.length === 0 ? <p className="text-sm text-neutral-500">{t('noData')}</p> : (
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-neutral-500"><th className="pb-2 font-medium">{t('store')}</th><th className="pb-2 text-right font-medium">{t('ordersCol')}</th><th className="pb-2 text-right font-medium">{t('value')}</th></tr></thead>
              <tbody>
                {data.top_sellers.map((s) => (
                  <tr key={s.store_name} className="border-t border-neutral-100"><td className="py-2 font-medium">{s.store_name}</td><td className="py-2 text-right tabular-nums">{s.orders}</td><td className="py-2 text-right font-semibold tabular-nums">{kz(s.gmv)}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        <section className="card flex flex-col gap-3 p-5">
          <h2 className="font-semibold">{t('recent')}</h2>
          {recent.length === 0 ? <p className="text-sm text-neutral-500">{t('none')}</p> : (
            <ul className="flex flex-col divide-y divide-neutral-100">
              {recent.slice(0, 10).map((o) => (
                <li key={o.number} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="flex flex-col"><span className="font-semibold">{o.number}</span><span className="text-xs text-neutral-500">{o.stores ?? '—'} · {timeFmt.format(new Date(o.created_at))}</span></span>
                  <span className="flex flex-col items-end"><span className="font-semibold tabular-nums">{kz(o.total_kz)}</span><span className={statusColor(o.status)}>{t(`st_${o.status}` as 'st_paid')}</span></span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <p className="text-xs text-neutral-500">{t('info')} {t('tvHint')}</p>
    </div>
  );
}

// ---------- TV / wall mode (dark, big, full-screen) ----------
function TvWall({ data, recent, ago, onExit }: { data: SalesData; recent: RecentOrder[]; ago: number; onExit: () => void }) {
  const t = useTranslations('cms.sales');
  const locale = useLocale();
  const kz = useKz();
  const [clock, setClock] = useState('');
  useEffect(() => {
    const f = new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Luanda' });
    const tick = () => setClock(f.format(new Date()));
    tick(); const id = setInterval(tick, 10_000); return () => clearInterval(id);
  }, [locale]);
  const maxGmv = Math.max(1, ...data.series_14d.map((p) => Number(p.gmv)));
  const timeFmt = new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'pt-PT', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Luanda' });

  const big = [
    { label: t('kpiSalesToday'), value: kz(data.today.gmv), sub: t('orders', { n: data.today.orders }) },
    { label: t('kpiRevenueToday'), value: kz(data.today.ei_revenue) },
    { label: t('kpiPending'), value: kz(data.pending.value), sub: t('orders', { n: data.pending.orders }) },
    { label: t('kpiToDeliver'), value: String(data.to_deliver) },
  ];

  return (
    <div className="fixed inset-0 z-50 flex flex-col gap-[2vh] overflow-hidden bg-ei-navy p-[3vh] text-white" style={{ fontVariantNumeric: 'tabular-nums' }}>
      <header className="flex items-center justify-between">
        <span className="flex items-center gap-3">
          <span className="rounded-lg bg-ei-yellow px-2 py-0.5 font-['Space_Grotesk',sans-serif] text-[3vh] font-bold text-ei-navy">Ei</span>
          <span className="text-[2.6vh] font-semibold">{t('title')}</span>
        </span>
        <span className="flex items-center gap-4 text-[2.2vh]">
          <span className="flex items-center gap-2"><span className="relative flex size-[1.4vh]"><span className="absolute inline-flex size-full animate-ping rounded-full bg-ei-green opacity-70" /><span className="relative inline-flex size-[1.4vh] rounded-full bg-ei-green" /></span>{ago < 15 ? t('live') : t('updatedAgo', { s: ago })}</span>
          <span className="tabular-nums opacity-80">{clock}</span>
          <button onClick={onExit} className="rounded-md border border-white/30 px-3 py-1 text-[1.8vh] opacity-80 hover:bg-white/10">{t('exit')}</button>
        </span>
      </header>

      <div className="grid grid-cols-4 gap-[2vh]">
        {big.map((k, i) => (
          <div key={k.label} className={`flex flex-col justify-between rounded-2xl p-[2.2vh] ${i === 0 ? 'bg-ei-yellow text-ei-navy' : 'bg-white/10'}`}>
            <span className="text-[2vh] font-medium opacity-80">{k.label}</span>
            <span className="mt-[1vh] text-[5vh] font-bold leading-none">{k.value}</span>
            <span className="mt-[0.5vh] text-[1.8vh] opacity-70">{k.sub ?? ' '}</span>
          </div>
        ))}
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[1.5fr_1fr] gap-[2vh]">
        <section className="flex min-h-0 flex-col gap-[1.5vh] rounded-2xl bg-white/5 p-[2.2vh]">
          <h2 className="text-[2.2vh] font-semibold opacity-90">{t('chartTitle')}</h2>
          {maxGmv <= 1 ? <p className="flex flex-1 items-center justify-center text-[2vh] opacity-60">{t('noData')}</p> : (
            <div className="flex min-h-0 flex-1 items-end gap-[0.8vh]">
              {data.series_14d.map((p, i) => (
                <div key={p.day} className="flex flex-1 flex-col items-center justify-end gap-[0.6vh]">
                  <div className="w-full rounded-t" style={{ height: `${Math.max(1, (Number(p.gmv) / maxGmv) * 100)}%`, background: i === data.series_14d.length - 1 ? '#FFE600' : '#3483FA' }} />
                  <span className="text-[1.3vh] opacity-60">{new Date(p.day).getDate()}</span>
                </div>
              ))}
            </div>
          )}
          <div className="flex justify-between border-t border-white/10 pt-[1.2vh] text-[1.9vh]">
            <span className="opacity-70">{t('kpiGmv30')}</span><span className="font-semibold">{kz(data.gmv_30d)}</span>
            <span className="opacity-70">{t('kpiPayouts')}</span><span className="font-semibold">{kz(data.payouts_open)}</span>
          </div>
        </section>

        <section className="flex min-h-0 flex-col gap-[1vh] rounded-2xl bg-white/5 p-[2.2vh]">
          <h2 className="text-[2.2vh] font-semibold opacity-90">{t('recent')}</h2>
          {recent.length === 0 ? <p className="flex flex-1 items-center justify-center text-[2vh] opacity-60">{t('none')}</p> : (
            <ul className="flex min-h-0 flex-1 flex-col gap-[0.4vh] overflow-hidden">
              {recent.slice(0, 9).map((o) => (
                <li key={o.number} className="flex items-center justify-between gap-2 border-b border-white/5 py-[0.7vh] text-[2vh]">
                  <span className="flex flex-col"><span className="font-semibold">{o.number}</span><span className="text-[1.5vh] opacity-60">{o.stores ?? '—'} · {timeFmt.format(new Date(o.created_at))}</span></span>
                  <span className="flex flex-col items-end"><span className="font-semibold">{kz(o.total_kz)}</span><span className={`text-[1.5vh] ${o.status === 'paid' || o.status === 'delivered' ? 'text-ei-green' : o.status === 'pending_payment' ? 'text-ei-yellow' : 'opacity-60'}`}>{t(`st_${o.status}` as 'st_paid')}</span></span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function statusColor(s: string) {
  return `text-xs ${s === 'paid' || s === 'delivered' ? 'text-ei-green' : s === 'pending_payment' ? 'text-amber-600' : 'text-neutral-500'}`;
}

function LiveTag({ ago, paused }: { ago: number; paused: boolean }) {
  const t = useTranslations('cms.sales');
  return (
    <span className={`flex items-center gap-2 text-sm font-semibold ${paused ? 'text-neutral-500' : 'text-ei-green'}`}>
      <span className="relative flex size-2.5">
        {!paused && <span className="absolute inline-flex size-full animate-ping rounded-full bg-ei-green opacity-60" />}
        <span className={`relative inline-flex size-2.5 rounded-full ${paused ? 'bg-neutral-400' : 'bg-ei-green'}`} />
      </span>
      {paused ? t('paused') : t('live')}
      <span className="font-normal text-neutral-500">· {ago < 2 ? t('updated') : t('updatedAgo', { s: ago })}</span>
    </span>
  );
}
