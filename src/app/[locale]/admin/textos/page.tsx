import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { AdminNav } from '@/components/AdminNav';
import { requireAdmin } from '@/lib/admin';
import { flatten } from '@/lib/site-texts';
import type { Locale } from '@/i18n/routing';
import pt from '../../../../../messages/pt.json';
import zh from '../../../../../messages/zh.json';
import { resetText, saveText } from './actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Textos do site' };

const BASE = { pt: flatten(pt), zh: flatten(zh) };
// The admin's own screens are left out: editing them could make this editor unusable.
const SECTIONS = Object.keys(pt).filter((s) => s !== 'cms');

type Search = { ns?: string; q?: string; changed?: string; ok?: string; reset?: string; err?: string; vars?: string; fail?: string };

export default async function TextsAdmin({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<Search> }) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const { supabase } = await requireAdmin(locale, '/admin/textos');
  const t = await getTranslations('cms.texts');
  const { data } = await supabase.from('site_texts').select('key,pt,zh');
  const over = new Map((data ?? []).map((r) => [r.key, r]));

  const q = (sp.q ?? '').trim().toLowerCase();
  const ns = sp.ns && SECTIONS.includes(sp.ns) ? sp.ns : q || sp.changed ? '' : 'home';
  const keys = Object.keys(BASE.pt).filter((k) => {
    const sec = k.split('.')[0];
    if (sec === 'cms' || (ns && sec !== ns)) return false;
    if (sp.changed && !over.has(k)) return false;
    if (!q) return true;
    const o = over.get(k);
    return [k, BASE.pt[k], BASE.zh[k], o?.pt, o?.zh].some((s) => s?.toLowerCase().includes(q));
  });
  const secName = (s: string) => (t.has(`sections.${s}`) ? t(`sections.${s}` as 'sections.home') : s);

  return (
    <>
      <Header variant="simple" />
      <main className="mx-auto flex w-full max-w-[1100px] flex-col gap-5 px-6 pb-14 pt-6">
        <AdminNav current="textos" />
        <div><h1 className="text-2xl font-semibold">{t('title')}</h1><p className="text-neutral-600">{t('sub')}</p></div>

        <form method="get" className="card flex flex-wrap items-end gap-3 p-4">
          <label className="field min-w-[180px] flex-1">{t('section')}
            <select name="ns" defaultValue={ns}>
              <option value="">{t('all')}</option>
              {SECTIONS.map((s) => <option key={s} value={s}>{secName(s)}</option>)}
            </select>
          </label>
          <label className="field min-w-[220px] flex-[2]">{t('search')}<input name="q" defaultValue={sp.q ?? ''} /></label>
          <label className="flex items-center gap-2 pb-3 text-sm"><input type="checkbox" name="changed" value="1" defaultChecked={!!sp.changed} className="size-4 accent-ei-blue" />{t('onlyChanged')}</label>
          <button className="btn-primary">{t('searchBtn')}</button>
        </form>

        <p className="text-sm text-neutral-600">{t('count', { count: keys.length })} · {t('changed', { count: over.size })} · {t('hintVars')}</p>

        <ul className="flex flex-col gap-3">
          {keys.map((k) => {
            const o = over.get(k);
            return (
              <li key={k} id={k} className={`card scroll-mt-4 p-4 ${o ? 'ring-2 ring-ei-blue/40' : ''}`}>
                <form action={saveText} className="flex flex-col gap-3">
                  <input type="hidden" name="key" value={k} /><input type="hidden" name="ns" value={ns} /><input type="hidden" name="q" value={sp.q ?? ''} />
                  {sp.changed && <input type="hidden" name="changed" value="1" />}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-neutral-500">{secName(k.split('.')[0])} · <code>{k}</code>{o && <span className="ml-2 rounded-full bg-ei-blue-soft px-2 py-0.5 text-ei-blue">{t('custom')}</span>}</span>
                    {sp.ok === k && <span role="status" className="text-sm text-green-700">{t('saved')}</span>}
                    {sp.reset === k && <span role="status" className="text-sm text-green-700">{t('resetDone')}</span>}
                    {sp.err === k && <span role="alert" className="text-sm text-red-700">{sp.fail ? t('err_save') : t('err_vars', { vars: sp.vars ?? '' })}</span>}
                  </div>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {(['pt', 'zh'] as const).map((l) => (
                      <label key={l} className="field">
                        <span>{l === 'pt' ? 'Português' : '中文'} <span className="font-normal text-neutral-500">· {t('original')}: {BASE[l][k]}</span></span>
                        <textarea name={l} rows={BASE[l][k].length > 70 ? 3 : 1} maxLength={600} defaultValue={o?.[l] ?? BASE[l][k]} lang={l === 'zh' ? 'zh' : 'pt'} />
                      </label>
                    ))}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button className="btn-primary !min-h-9 !px-4 !py-1 text-[13px]">{t('save')}</button>
                    {o && <button formAction={resetText} className="btn-soft !min-h-9 !px-4 !py-1 text-[13px]">{t('reset')}</button>}
                  </div>
                </form>
              </li>
            );
          })}
        </ul>
        {keys.length === 0 && <p className="card p-8 text-center text-neutral-600"><Link href="/admin/textos">{t('all')}</Link></p>}
      </main>
    </>
  );
}
