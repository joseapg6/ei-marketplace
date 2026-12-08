'use client';

import { useState } from 'react';
import { embedImage } from '@/lib/visual-search';

/** Photo picker for a listing. Computes the visual-search vector of each photo in the browser while the seller fills the form. */
export function PhotosInput({ label, indexing, ready }: { label: string; indexing: string; ready: string }) {
  const [embeddings, setEmbeddings] = useState<(number[] | null)[]>([]);
  const [state, setState] = useState<'idle' | 'working' | 'ready'>('idle');
  const [previews, setPreviews] = useState<string[]>([]);

  const onChange = async (files: FileList | null) => {
    const list = Array.from(files ?? []).filter((f) => f.type.startsWith('image/')).slice(0, 10);
    setPreviews(list.map((f) => URL.createObjectURL(f)));
    setEmbeddings([]);
    if (list.length === 0) return setState('idle');
    setState('working');
    const out: (number[] | null)[] = [];
    for (const f of list) {
      try { out.push(await embedImage(f)); } catch { out.push(null); }
    }
    setEmbeddings(out);
    setState('ready');
  };

  return (
    <div className="flex flex-col gap-2">
      <label className="field">{label}
        <input name="photos" type="file" accept="image/*" multiple onChange={(e) => onChange(e.target.files)} />
      </label>
      <input type="hidden" name="photo_embeddings" value={JSON.stringify(embeddings)} />
      {previews.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {previews.map((src, i) => <img key={i} src={src} alt="" className="size-16 rounded-md border border-neutral-200 object-cover" />)}
        </div>
      )}
      {state !== 'idle' && (
        <span aria-live="polite" className={`text-xs ${state === 'ready' ? 'text-ei-green' : 'text-neutral-600'}`}>{state === 'ready' ? ready : indexing}</span>
      )}
    </div>
  );
}
