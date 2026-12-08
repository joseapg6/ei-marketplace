'use client';

import { useState } from 'react';
import { createBrowserClient } from '@supabase/ssr';
import { EMBEDDING_TAG, embedImage } from '@/lib/visual-search';

/** Computes visual-search vectors for product photos that do not have one yet (photos listed before the feature, or skipped). */
export function Reindex({ labels }: { labels: { start: string; working: string; done: string; none: string } }) {
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabase = createBrowserClient(url, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
    let total = 0;
    for (;;) {
      const { data, error } = await supabase.rpc('admin_images_without_embedding', { p_limit: 20 });
      if (error) { setMsg(error.message); break; }
      const rows = (data ?? []) as { id: number; storage_path: string }[];
      if (rows.length === 0) break;
      let progressed = 0;
      for (const r of rows) {
        try {
          const src = /^https?:\/\//.test(r.storage_path) ? r.storage_path : `${url}/storage/v1/object/public/product-images/${r.storage_path}`;
          const blob = await (await fetch(src)).blob();
          const emb = await embedImage(blob);
          const { error: e } = await supabase.rpc('admin_set_image_embedding', { p_image: r.id, p_embedding: JSON.stringify(emb), p_model: EMBEDDING_TAG });
          if (!e) { total++; progressed++; setMsg(`${labels.working} ${total}`); }
        } catch (e) { console.error('[reindex]', r.id, e); }
      }
      if (progressed === 0) break; // avoid looping on images that keep failing
    }
    setMsg(total ? `${labels.done} ${total}` : labels.none);
    setBusy(false);
  };

  return (
    <div className="flex flex-col items-start gap-3">
      <button onClick={run} disabled={busy} className="btn-primary">{labels.start}</button>
      <p aria-live="polite" className="text-sm text-neutral-600">{msg}</p>
    </div>
  );
}
