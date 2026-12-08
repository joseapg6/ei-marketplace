'use server';

import { revalidatePath, revalidateTag } from 'next/cache';
import { getLocale } from 'next-intl/server';
import { redirect, type Locale } from '@/i18n/routing';
import { requireAdmin } from '@/lib/admin';
import { flatten, SITE_TEXTS_TAG } from '@/lib/site-texts';
import pt from '../../../../../messages/pt.json';
import zh from '../../../../../messages/zh.json';

const BASE = { pt: flatten(pt), zh: flatten(zh) };
const vars = (s: string) => [...new Set([...s.matchAll(/\{\s*(\w+)\s*[,}]/g)].map((m) => m[1]))]; // ICU arguments: {name} or {name, plural, …}
const balanced = (s: string) => { let d = 0; for (const c of s.replace(/'[^']*'/g, '')) { if (c === '{') d++; if (c === '}') d--; if (d < 0) return false; } return d === 0; };

function back(locale: Locale, f: FormData, extra: Record<string, string>) {
  const qs = new URLSearchParams({ ns: String(f.get('ns') ?? ''), q: String(f.get('q') ?? ''), ...extra });
  if (f.get('changed')) qs.set('changed', '1');
  redirect({ href: `/admin/textos?${qs}#${encodeURIComponent(String(f.get('key')))}`, locale });
}

export async function saveText(f: FormData) {
  const locale = (await getLocale()) as Locale;
  const { supabase } = await requireAdmin(locale, '/admin/textos');
  const key = String(f.get('key') ?? '');
  if (!(key in BASE.pt)) return;
  const clean = (l: 'pt' | 'zh') => { const v = String(f.get(l) ?? '').trim().slice(0, 600); return v && v !== BASE[l][key] ? v : null; };
  const values = { pt: clean('pt'), zh: clean('zh') };
  for (const l of ['pt', 'zh'] as const) {
    const v = values[l]; if (!v) continue;
    const need = vars(BASE[l][key]); const missing = need.filter((x) => !vars(v).includes(x));
    if (missing.length || !balanced(v)) back(locale, f, { err: key, vars: need.map((x) => `{${x}}`).join(' ') });
  }
  const { error } = values.pt || values.zh
    ? await supabase.from('site_texts').upsert({ key, ...values })
    : await supabase.from('site_texts').delete().eq('key', key);
  if (error) back(locale, f, { err: key, fail: '1' });
  revalidateTag(SITE_TEXTS_TAG);
  revalidatePath('/', 'layout');
  back(locale, f, { ok: key });
}

export async function resetText(f: FormData) {
  const locale = (await getLocale()) as Locale;
  const { supabase } = await requireAdmin(locale, '/admin/textos');
  await supabase.from('site_texts').delete().eq('key', String(f.get('key') ?? ''));
  revalidateTag(SITE_TEXTS_TAG);
  revalidatePath('/', 'layout');
  back(locale, f, { reset: String(f.get('key')) });
}
