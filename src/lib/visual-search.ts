'use client';

/**
 * Visual search in the browser with Transformers.js + MobileCLIP-S0 (vision encoder, fp16, ~23 MB (int8 lost too much precision in tests)).
 * The library and the model are fetched only when someone uses image search, then cached by the browser.
 * The same function is used to index listing photos and to embed the buyer's photo, so vectors are comparable.
 */

export const EMBEDDING_MODEL = 'Xenova/mobileclip_s0';
export const EMBEDDING_TAG = 'Xenova/mobileclip_s0:fp16';
const LIB_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2';

type Tensor = { normalize: () => Tensor; tolist: () => number[][] };
type TF = {
  AutoProcessor: { from_pretrained: (id: string) => Promise<(img: unknown) => Promise<Record<string, unknown>>> };
  CLIPVisionModelWithProjection: { from_pretrained: (id: string, o: Record<string, unknown>) => Promise<(inputs: Record<string, unknown>) => Promise<{ image_embeds: Tensor }>> };
  RawImage: { fromBlob: (b: Blob) => Promise<unknown> };
};

let loading: Promise<{ processor: (img: unknown) => Promise<Record<string, unknown>>; model: (i: Record<string, unknown>) => Promise<{ image_embeds: Tensor }>; RawImage: TF['RawImage'] }> | null = null;

function load() {
  if (!loading) {
    loading = (async () => {
      const tf = (await import(/* webpackIgnore: true */ LIB_URL)) as TF;
      const [processor, model] = await Promise.all([
        tf.AutoProcessor.from_pretrained(EMBEDDING_MODEL),
        tf.CLIPVisionModelWithProjection.from_pretrained(EMBEDDING_MODEL, { dtype: 'fp16' }),
      ]);
      return { processor, model, RawImage: tf.RawImage };
    })().catch((e) => { loading = null; throw e; });
  }
  return loading;
}

/** Shrinks big photos before inference (faster on phones, same result: the model works at 256 px). */
async function downscale(file: Blob, max = 512): Promise<Blob> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    if (scale === 1) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    return await new Promise((res) => canvas.toBlob((b) => res(b ?? file), 'image/jpeg', 0.9));
  } catch {
    return file;
  }
}

/** Returns a unit-length 512-dim vector for the picture. */
export async function embedImage(file: Blob): Promise<number[]> {
  const { processor, model, RawImage } = await load();
  const image = await RawImage.fromBlob(await downscale(file));
  const inputs = await processor(image);
  const { image_embeds } = await model(inputs);
  return image_embeds.normalize().tolist()[0].map((x) => Math.round(x * 1e6) / 1e6);
}

/** Starts downloading the model ahead of time (e.g. when the camera button is focused). */
export function preloadVisualSearch() {
  load().catch(() => {});
}

export const SEARCH_KEY = 'ei:image-search';
