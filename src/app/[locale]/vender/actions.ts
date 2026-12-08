'use server';

import { revalidatePath } from 'next/cache';
import { getLocale } from 'next-intl/server';
import { redirect } from '@/i18n/routing';
import { createClient } from '@/lib/supabase/server';
import { BANKS, BI_REGEX, IBAN_REGEX, NIF_REGEX, PROVINCE_NAMES, normalizeIban, normalizeNif, type DocType, type SellerKind } from '@/lib/angola';

const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? '').trim().slice(0, max);
const num = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? '').replace(/[^\d.,]/g, '').replace(/\./g, '').replace(',', '.');
  return v === '' ? null : Number(v);
};
const DOC_TYPES: DocType[] = ['bi', 'nif_proof', 'commercial_registry', 'commercial_license', 'statutes', 'iban_proof', 'other'];
const DOC_MIME = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

async function requireUser(next = '/vender') {
  const locale = await getLocale();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: `/entrar?next=${next}`, locale });
  return { supabase, user: user!, locale };
}

/** Creates or updates the seller (status stays draft/rejected) with Angolan business data. */
export async function saveSeller(formData: FormData) {
  const { supabase, user, locale } = await requireUser();
  const kindRaw = str(formData, 'kind');
  const kind: SellerKind = kindRaw === 'company' || kindRaw === 'sole_trader' ? kindRaw : 'individual';
  const storeName = str(formData, 'store_name', 80);
  const legalName = str(formData, 'legal_name', 160);
  const province = str(formData, 'province', 40);
  const municipality = str(formData, 'municipality', 80);
  const nif = normalizeNif(str(formData, 'nif', 20));
  const repBi = normalizeNif(str(formData, 'legal_rep_bi', 20));
  const ibanRaw = normalizeIban(str(formData, 'iban', 40));
  const bankSel = str(formData, 'bank', 80);
  const bank = bankSel === 'Outro' ? str(formData, 'bank_other', 80) : bankSel;
  const phone = str(formData, 'phone', 30);

  const valid =
    storeName.length >= 2 && legalName.length >= 2 && PROVINCE_NAMES.includes(province) && municipality.length >= 2 &&
    NIF_REGEX.test(nif) && phone.length >= 9 && IBAN_REGEX.test(ibanRaw) && (BANKS as readonly string[]).includes(bankSel) && bank.length >= 2 &&
    (kind === 'individual' || (str(formData, 'legal_rep_name', 120).length >= 2 && BI_REGEX.test(repBi))) &&
    formData.get('terms') === 'on';
  if (!valid) redirect({ href: '/vender?edit=1&e=1', locale });

  const { data: existing } = await supabase.from('sellers').select('id,status').eq('user_id', user.id).maybeSingle();
  if (existing && !['draft', 'rejected'].includes(existing.status)) redirect({ href: '/vender/documentos', locale });

  let sellerId = existing?.id as string | undefined;
  if (sellerId) {
    const { error } = await supabase.from('sellers').update({ kind, store_name: storeName, legal_name: legalName, province, municipality }).eq('id', sellerId);
    if (error) { console.error('[saveSeller.update]', error.message); redirect({ href: '/vender?edit=1&e=1', locale }); }
  } else {
    const { data, error } = await supabase.from('sellers')
      .insert({ user_id: user.id, kind, store_name: storeName, legal_name: legalName, province, municipality })
      .select('id').single();
    if (error || !data) { console.error('[saveSeller.insert]', error?.message); redirect({ href: '/vender?e=1', locale }); }
    sellerId = data!.id;
  }

  const priv = {
    seller_id: sellerId!,
    nif,
    phone,
    email: str(formData, 'email', 120) || null,
    address: str(formData, 'address', 200) || null,
    landmark: str(formData, 'landmark', 120) || null,
    municipality,
    bank_name: bank,
    iban: ibanRaw,
    account_holder: str(formData, 'holder', 120) || legalName,
    legal_rep_name: kind === 'individual' ? null : str(formData, 'legal_rep_name', 120),
    legal_rep_bi: kind === 'individual' ? null : repBi,
    commercial_registry_no: str(formData, 'commercial_registry_no', 60) || null,
    business_activity: str(formData, 'business_activity', 120) || null,
  };
  const { error: privErr } = await supabase.from('seller_private').upsert(priv, { onConflict: 'seller_id' });
  if (privErr) { console.error('[saveSeller.private]', privErr.message); redirect({ href: '/vender?edit=1&e=1', locale }); }

  redirect({ href: '/vender/documentos', locale });
}

/** Uploads one document to the private bucket and records it. Replaces an existing one of the same type. */
export async function uploadSellerDocument(formData: FormData) {
  const { supabase, user, locale } = await requireUser('/vender/documentos');
  const docType = str(formData, 'doc_type', 40) as DocType;
  const file = formData.get('file');
  if (!DOC_TYPES.includes(docType) || !(file instanceof File) || file.size === 0 || file.size > 10 * 1024 * 1024 || !DOC_MIME.includes(file.type)) {
    redirect({ href: '/vender/documentos?e=file', locale });
  }
  const { data: seller } = await supabase.from('sellers').select('id,status').eq('user_id', user.id).maybeSingle();
  if (!seller || !['draft', 'rejected'].includes(seller.status)) redirect({ href: '/vender/documentos', locale });

  const f = file as File;
  const ext = (f.name.split('.').pop() || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'pdf';
  const path = `${user.id}/${docType}-${crypto.randomUUID()}.${ext}`;
  const { error: upErr } = await supabase.storage.from('seller-documents').upload(path, f, { contentType: f.type, upsert: false });
  if (upErr) { console.error('[uploadDoc]', upErr.message); redirect({ href: '/vender/documentos?e=file', locale }); }

  if (docType !== 'other') {
    const { data: old } = await supabase.from('seller_documents').select('id,storage_path').eq('seller_id', seller!.id).eq('doc_type', docType);
    if (old?.length) {
      await supabase.from('seller_documents').delete().in('id', old.map((o) => o.id));
      await supabase.storage.from('seller-documents').remove(old.map((o) => o.storage_path));
    }
  }
  const { error } = await supabase.from('seller_documents').insert({ seller_id: seller!.id, doc_type: docType, storage_path: path, original_name: f.name.slice(0, 160) });
  if (error) console.error('[uploadDoc.insert]', error.message);
  revalidatePath(`/${locale}/vender/documentos`);
}

export async function removeSellerDocument(formData: FormData) {
  const { supabase, locale } = await requireUser('/vender/documentos');
  const id = Number(formData.get('id'));
  const { data: doc } = await supabase.from('seller_documents').select('id,storage_path').eq('id', id).maybeSingle();
  if (doc) {
    const { error } = await supabase.from('seller_documents').delete().eq('id', doc.id);
    if (!error) await supabase.storage.from('seller-documents').remove([doc.storage_path]);
  }
  revalidatePath(`/${locale}/vender/documentos`);
}

/** draft|rejected -> pending_review. The database trigger re-checks NIF and required documents. */
export async function submitForReview() {
  const { supabase, user, locale } = await requireUser('/vender/documentos');
  const { error } = await supabase.from('sellers').update({ status: 'pending_review' }).eq('user_id', user.id);
  if (error) {
    console.error('[submitForReview]', error.message);
    redirect({ href: `/vender/documentos?e=${error.message.includes('documents_missing') ? 'docs' : '1'}`, locale });
  }
  revalidatePath(`/${locale}/vender/documentos`);
}

export async function createProduct(formData: FormData) {
  const { supabase, user, locale } = await requireUser('/vender/anunciar');
  const { data: seller } = await supabase.from('sellers').select('id,status').eq('user_id', user.id).maybeSingle();
  if (!seller) redirect({ href: '/vender', locale });

  const price = num(formData, 'price');
  const oldPrice = num(formData, 'old_price');
  const stock = Math.max(0, Math.floor(Number(formData.get('stock') ?? 0) || 0));
  const titlePt = str(formData, 'title_pt', 160);
  if (titlePt.length < 5 || price == null || !(price >= 0)) redirect({ href: '/vender/anunciar?e=1', locale });

  // Only approved sellers publish; everyone else saves drafts (also enforced by a DB trigger).
  const wantsPublish = formData.get('intent') !== 'draft';
  const status = wantsPublish && seller!.status === 'active' ? 'active' : 'draft';

  const { data: product, error } = await supabase
    .from('products')
    .insert({
      seller_id: seller!.id,
      category_id: Number(formData.get('category_id')) || null,
      title_pt: titlePt,
      title_zh: str(formData, 'title_zh', 160) || null,
      description_pt: str(formData, 'description_pt', 5000) || null,
      description_zh: str(formData, 'description_zh', 5000) || null,
      brand: str(formData, 'brand', 80) || null,
      model: str(formData, 'model', 80) || null,
      color: str(formData, 'color', 40) || null,
      condition: formData.get('condition') === 'used' ? 'used' : 'new',
      price_kz: price,
      old_price_kz: oldPrice && oldPrice > price! ? oldPrice : null,
      stock,
      sku: str(formData, 'sku', 60) || null,
      listing_type: formData.get('listing_type') === 'premium' ? 'premium' : 'classic',
      shipping_mode: formData.get('shipping_mode') === 'arrange' ? 'arrange' : 'ei',
      bulky: formData.get('bulky') === 'on',
      status,
    })
    .select('id')
    .single();
  if (error || !product) {
    console.error('[createProduct]', error?.message);
    redirect({ href: '/vender/anunciar?e=1', locale });
  }

  const files = formData.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0).slice(0, 10);
  // Visual-search vectors computed in the seller's browser, one per photo (same order). Optional: admin can re-index.
  let embeddings: (number[] | null)[] = [];
  try {
    const raw = JSON.parse(String(formData.get('photo_embeddings') ?? '[]'));
    if (Array.isArray(raw)) embeddings = raw.map((e) => (Array.isArray(e) && e.length === 512 && e.every((x) => typeof x === 'number' && Number.isFinite(x)) ? e : null));
  } catch { embeddings = []; }
  let pos = 0;
  for (const file of files) {
    if (!file.type.startsWith('image/') || file.size > 5 * 1024 * 1024) continue;
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'jpg';
    const path = `${user.id}/${product!.id}/${pos}-${crypto.randomUUID()}.${ext}`;
    const { error: upErr } = await supabase.storage.from('product-images').upload(path, file, { contentType: file.type, upsert: false });
    if (upErr) { console.error('[createProduct.upload]', upErr.message); continue; }
    const emb = embeddings[files.indexOf(file)] ?? null;
    await supabase.from('product_images').insert({ product_id: product!.id, storage_path: path, position: pos, ...(emb ? { embedding: JSON.stringify(emb), embedding_model: 'Xenova/mobileclip_s0:fp16' } : {}) });
    pos++;
  }

  revalidatePath(`/${locale}`);
  redirect({ href: '/vender/anuncios?ok=1', locale });
}

export async function setProductStatus(formData: FormData) {
  const { supabase, locale } = await requireUser('/vender/anuncios');
  const id = String(formData.get('id') ?? '');
  const statusRaw = formData.get('status');
  const statusPatch = statusRaw ? { status: statusRaw === 'paused' ? 'paused' : 'active' } : {};
  const { error } = await supabase.from('products').update({ status }).eq('id', id);
  if (error) console.error('[setProductStatus]', error.message);
  revalidatePath(`/${locale}/vender/anuncios`);
}

export async function updateProduct(formData: FormData) {
  const { supabase, locale } = await requireUser('/vender/anuncios');
  const id = String(formData.get('id') ?? '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const num = (k: string) => { const v = Number(String(formData.get(k) ?? '').replace(/[^\d.]/g, '')); return Number.isFinite(v) ? v : NaN; };
  const price = num('price');
  const oldRaw = String(formData.get('old_price') ?? '').trim();
  const old = oldRaw ? num('old_price') : null;
  const stock = Math.max(0, Math.floor(num('stock')));
  const title = String(formData.get('title_pt') ?? '').trim().slice(0, 160);
  if (!(price > 0) || title.length < 5 || Number.isNaN(stock) || (old != null && !(old > price))) redirect({ href: `/vender/anuncios/${id}?e=1`, locale });
  const statusRaw = formData.get('status');
  const statusPatch = statusRaw ? { status: statusRaw === 'paused' ? 'paused' : 'active' } : {};
  const { error } = await supabase.from('products').update({
    title_pt: title,
    title_zh: String(formData.get('title_zh') ?? '').trim().slice(0, 160) || null,
    description_pt: String(formData.get('description_pt') ?? '').trim().slice(0, 5000) || null,
    description_zh: String(formData.get('description_zh') ?? '').trim().slice(0, 5000) || null,
    price_kz: price, old_price_kz: old, stock, bulky: formData.get('bulky') === 'on', ...statusPatch,
  }).eq('id', id);
  if (error) { console.error('[updateProduct]', error.message); redirect({ href: `/vender/anuncios/${id}?e=1`, locale }); }
  revalidatePath(`/${locale}/produto/${id}`);
  redirect({ href: '/vender/anuncios?ok=1', locale });
}
