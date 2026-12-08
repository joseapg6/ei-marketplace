import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link, redirect } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { OPTIONAL_DOCS, REQUIRED_DOCS, type DocType, type SellerKind } from '@/lib/angola';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';
import { removeSellerDocument, submitForReview, uploadSellerDocument } from '../actions';
import { SellerStatus } from '../SellerStatus';
import { IconCheck } from '@/components/icons';

export const metadata = { title: 'Documentos da loja' };

export default async function SellerDocuments({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ e?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { e } = await searchParams;
  const t = await getTranslations('seller');
  const ta = await getTranslations('auth');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: '/entrar?next=/vender/documentos', locale });
  const { data: seller } = await supabase.from('sellers').select('id,kind,status,review_notes,store_name').eq('user_id', user!.id).maybeSingle();
  if (!seller) redirect({ href: '/vender', locale });

  const kind = seller!.kind as SellerKind;
  const editable = ['draft', 'rejected'].includes(seller!.status);
  const { data: docs } = await supabase.from('seller_documents').select('id,doc_type,original_name,uploaded_at').eq('seller_id', seller!.id).order('uploaded_at');
  const byType = new Map<string, { id: number; original_name: string | null }[]>();
  (docs ?? []).forEach((d) => byType.set(d.doc_type, [...(byType.get(d.doc_type) ?? []), d]));
  const required = REQUIRED_DOCS[kind];
  const list: { type: DocType; req: boolean }[] = [...required.map((type) => ({ type, req: true })), ...OPTIONAL_DOCS[kind].map((type) => ({ type, req: false }))];
  const ready = required.every((d) => byType.has(d));

  return (
    <>
      <Header variant="simple" />
      <main className="mx-auto flex w-full max-w-[860px] flex-col gap-5 px-6 pb-14 pt-9">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="text-[13px] text-neutral-600">{seller!.store_name}</span>
            <h1 className="text-[28px] font-semibold">{t('docsTitle')}</h1>
          </div>
          {editable && <Link href="/vender?edit=1" className="text-sm">{t('editData')}</Link>}
        </div>
        <SellerStatus status={seller!.status} notes={seller!.review_notes} />
        {e && <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{e === 'docs' ? t('missingDocs') : e === 'file' ? t('fileHint') : ta('error')}</p>}

        <section className="card flex flex-col gap-3 p-6">
          <p className="text-sm text-neutral-600">{t('docsIntro')}</p>
          {list.map(({ type, req }) => {
            const files = byType.get(type) ?? [];
            return (
              <div key={type} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-neutral-200 p-4">
                <div className="flex flex-col gap-1">
                  <span className="font-semibold">{t(`doc_${type}` as 'doc_bi')} <span className={`text-xs ${req ? 'text-red-600' : 'text-neutral-500'}`}>{req ? t('docRequired') : t('docOptional')}</span></span>
                  {files.map((f) => (
                    <span key={f.id} className="flex items-center gap-2 text-[13px] text-ei-green">
                      <IconCheck className="inline size-4 align-[-3px] text-ei-green" /> {f.original_name ?? type}
                      {editable && (
                        <form action={removeSellerDocument}><input type="hidden" name="id" value={f.id} /><button className="text-xs text-ei-blue underline">{t('remove')}</button></form>
                      )}
                    </span>
                  ))}
                </div>
                {editable && (
                  <form action={uploadSellerDocument} encType="multipart/form-data" className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="doc_type" value={type} />
                    <label className="sr-only" htmlFor={`f-${type}`}>{t(`doc_${type}` as 'doc_bi')}</label>
                    <input id={`f-${type}`} type="file" name="file" required accept="application/pdf,image/jpeg,image/png,image/webp" className="max-w-[220px] text-xs" />
                    <button className="btn-soft !min-h-9 !px-3 !py-1.5 text-sm">{files.length ? t('replace') : t('upload')}</button>
                  </form>
                )}
              </div>
            );
          })}
          <p className="text-xs text-neutral-500">{t('fileHint')}</p>
        </section>

        {editable && (
          <form action={submitForReview} className="flex flex-col items-end gap-2">
            {!ready && <span className="text-sm text-red-600">{t('missingDocs')}</span>}
            <button className="btn-primary" disabled={!ready}>{t('submit')}</button>
          </form>
        )}
        {seller!.status !== 'active' && (
          <p className="text-sm text-neutral-600">{t('draftOnly')} <Link href="/vender/anunciar">{t('newListing')}</Link></p>
        )}
      </main>
    </>
  );
}
