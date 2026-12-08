import 'server-only';
import { createClient as createPlainClient } from '@supabase/supabase-js';
import { unstable_cache } from 'next/cache';

export type TextOverride = { key: string; pt: string | null; zh: string | null };
export const SITE_TEXTS_TAG = 'site-texts';

/** Admin overrides for messages/*.json, cached for 5 min and refreshed right away when an admin saves (revalidateTag). */
export const getTextOverrides = unstable_cache(
  async (): Promise<TextOverride[]> => {
    const supabase = createPlainClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false } });
    const { data, error } = await supabase.from('site_texts').select('key,pt,zh');
    if (error) return [];
    return data ?? [];
  },
  ['site-texts-v1'],
  { tags: [SITE_TEXTS_TAG], revalidate: 300 },
);

/** Returns a copy of `messages` with the overrides for `locale` applied (only to keys that exist). */
export function applyOverrides<T extends Record<string, unknown>>(messages: T, overrides: TextOverride[], locale: 'pt' | 'zh'): T {
  const out = structuredClone(messages) as Record<string, unknown>;
  for (const o of overrides) {
    const value = o[locale];
    if (value == null || value === '') continue;
    const parts = o.key.split('.');
    let node: Record<string, unknown> | undefined = out;
    for (const p of parts.slice(0, -1)) node = node?.[p] as Record<string, unknown> | undefined;
    const last = parts[parts.length - 1];
    if (node && typeof node[last] === 'string') node[last] = value;
  }
  return out as T;
}

/** Flattens a messages object into dotted keys. */
export function flatten(obj: Record<string, unknown>, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v && typeof v === 'object') Object.assign(out, flatten(v as Record<string, unknown>, `${prefix}${k}.`));
    else out[`${prefix}${k}`] = String(v);
  }
  return out;
}
