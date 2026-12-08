import { NextResponse } from 'next/server';
import { getCardsByIds } from '@/lib/products';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

// POST { embedding: number[512], locale } → similar active products. Used by the web and by the app's search screen.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { embedding?: unknown; locale?: string } | null;
  const emb = body?.embedding;
  if (!Array.isArray(emb) || emb.length !== 512 || !emb.every((x) => typeof x === 'number' && Number.isFinite(x))) {
    return NextResponse.json({ error: 'invalid_embedding' }, { status: 400 });
  }
  const locale = body?.locale === 'zh' ? 'zh' : 'pt';
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('search_products_by_image', { p_embedding: JSON.stringify(emb), p_limit: 24 });
  if (error) {
    console.error('[search/image]', error.message);
    return NextResponse.json({ error: 'search_failed' }, { status: 500 });
  }
  const rows = (data ?? []) as { product_id: string; similarity: number }[];
  const sim = new Map(rows.map((r) => [r.product_id, r.similarity]));
  const cards = await getCardsByIds(locale, rows.map((r) => r.product_id));
  return NextResponse.json({ results: cards.map((c) => ({ ...c, similarity: sim.get(c.id) ?? 0 })) }, { headers: { 'Cache-Control': 'no-store' } });
}
