import { revalidatePath } from 'next/cache';
import { getLocale, getTranslations, setRequestLocale } from 'next-intl/server';
import { redirect } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';
import { IconExternal } from '@/components/icons';
import { AdminNav } from '@/components/AdminNav';

export const metadata = { title: 'Aprovação de lojas' };

async function review(formData: FormData) {
  'use server';
  const supabase = await createClient();
  const id = String(formData.get('id') ?? '');
  const decision = formData.get('decision') === 'approve' ? 'active' : 'rejected';
  const notes = String(formData.get('notes') ?? '').trim().slice(0, 1000) || null;
  // RLS + trigger: only admins can set active/rejected; reviewed_at/by are stamped by the database.
  const { error } = await supabase.from('sellers').update({ status: decision, review_notes: notes }).eq('id', id).eq('status', 'pending_review');
  if (error) console.error('[admin.review]', error.message);
  revalidatePath(`/${await getLocale()}/admin/vendedores`);
}

type Pending = {
  id: string; kind: string; store_name: string; legal_name: string | null; province: string; municipality: string | null; submitted_at: string | null;
  seller_private: { nif: string | null; phone: string | null; email: string | null; iban: string | null; bank_name: string | null; legal_rep_name: string | null; legal_rep_bi: string | null } | null;
  seller_documents: { id: number; doc_type: string; storage_path: string; original_name: string | null }[];
};

export default async function AdminSellers({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('admin');
  const ts = await getTranslations('seller');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: '/entrar?next=/admin/vendedores', locale });
  const { data: me } = await supabase.from('admins').select('user_id').eq('user_id', user!.id).maybeSingle();

  if (!me) {
    return (<><Header variant="simple" /><main className="mx-auto w-full max-w-[860px] px-6 py-10"><p className="card p-8 text-center">{t('forbidden')}</p></main></>);
  }

  const { data } = await supabase
    .from('sellers')
    .select('id,kind,store_name,legal_name,province,municipality,submitted_at,seller_private(nif,phone,email,iban,bank_name,legal_rep_name,legal_rep_bi),seller_documents(id,doc_type,storage_path,original_name)')
    .eq('status', 'pending_review')
    .order('submitted_at', { ascending: true });
  const pending = (data ?? []) as unknown as Pending[];

  // Short-lived signed links for private documents (10 minutes).
  const paths = pending.flatMap((p) => p.seller_documents.map((d) => d.storage_path));
  const signed = new Map<string, string>();
  if (paths.length) {
    const { data: urls } = await supabase.storage.from('seller-documents').createSignedUrls(paths, 600);
    (urls ?? []).forEach((u) => u.path && u.signedUrl && signed.set(u.path, u.signedUrl));
  }

  return (
    <>
      <Header variant="simple" />
      <main className="mx-auto flex w-full max-w-[1000px] flex-col gap-4 px-6 pb-14 pt-6">
        <AdminNav current="vendedores" />
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        {pending.length === 0 && <p className="card p-8 text-center text-neutral-600">{t('none')}</p>}
        {pending.map((p) => (
          <article key={p.id} className="card flex flex-col gap-3 p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-lg font-semibold">{p.store_name} <span className="text-sm font-normal text-neutral-600">· {ts(p.kind as 'company')}</span></h2>
              <span className="text-xs text-neutral-500">{t('submittedAt')} {p.submitted_at ? new Date(p.submitted_at).toLocaleString(locale === 'zh' ? 'zh-CN' : 'pt-AO') : '—'}</span>
            </div>
            <dl className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-x-6 gap-y-1 text-sm">
              <div><dt className="text-neutral-500">{ts('legalName')}</dt><dd>{p.legal_name}</dd></div>
              <div><dt className="text-neutral-500">{ts('nif')}</dt><dd className="font-mono">{p.seller_private?.nif}</dd></div>
              <div><dt className="text-neutral-500">{ts('province')}</dt><dd>{p.province}{p.municipality ? ` · ${p.municipality}` : ''}</dd></div>
              <div><dt className="text-neutral-500">{ts('phone')}</dt><dd>{p.seller_private?.phone}</dd></div>
              <div><dt className="text-neutral-500">{ts('legalRep')}</dt><dd>{p.seller_private?.legal_rep_name ?? '—'} {p.seller_private?.legal_rep_bi ? `(${p.seller_private.legal_rep_bi})` : ''}</dd></div>
              <div><dt className="text-neutral-500">{ts('iban')}</dt><dd className="font-mono">{p.seller_private?.bank_name} · {p.seller_private?.iban}</dd></div>
            </dl>
            <ul className="flex flex-wrap gap-2 text-sm">
              {p.seller_documents.map((d) => (
                <li key={d.id}><a href={signed.get(d.storage_path) ?? '#'} target="_blank" rel="noopener noreferrer" className="btn-soft !min-h-9 !px-3 !py-1.5">{ts(`doc_${d.doc_type}` as 'doc_bi')} <IconExternal /></a></li>
              ))}
            </ul>
            <form action={review} className="flex flex-col gap-2">
              <input type="hidden" name="id" value={p.id} />
              <label className="field">{t('notes')}<textarea name="notes" rows={2} maxLength={1000} /></label>
              <div className="flex justify-end gap-2">
                <button name="decision" value="reject" className="btn-soft !bg-red-50 !text-red-700">{t('reject')}</button>
                <button name="decision" value="approve" className="btn-primary">{t('approve')}</button>
              </div>
            </form>
          </article>
        ))}
      </main>
    </>
  );
}
