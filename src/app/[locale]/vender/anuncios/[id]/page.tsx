import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link, redirect } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';
import { updateProduct } from '../../actions';
import { IconArrowLeft } from '@/components/icons';

export const metadata = { title: 'Editar anúncio' };

export default async function EditListing({ params, searchParams }: { params: Promise<{ locale: Locale; id: string }>; searchParams: Promise<{ e?: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { e } = await searchParams;
  const t = await getTranslations('seller');
  const te = await getTranslations('edit');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: `/entrar?next=/vender/anuncios/${id}`, locale });
  const { data: seller } = await supabase.from('sellers').select('id,status').eq('user_id', user!.id).maybeSingle();
  const { data: p } = await supabase.from('products').select('id,seller_id,title_pt,title_zh,description_pt,description_zh,price_kz,old_price_kz,stock,bulky,status').eq('id', id).maybeSingle();
  if (!seller || !p || p.seller_id !== seller.id) notFound();
  const canPublish = seller.status === 'active';
  return (
    <>
      <Header variant="simple" />
      <main className="mx-auto flex w-full max-w-[800px] flex-col gap-4 px-6 pb-14 pt-6">
        <Link href="/vender/anuncios" className="text-sm"><IconArrowLeft className="inline size-4 align-[-3px]" /> {t('listingsTitle')}</Link>
        <h1 className="text-2xl font-semibold">{te('title')}</h1>
        {e && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{t('formError')}</p>}
        <form action={updateProduct} className="card flex flex-col gap-4 p-6">
          <input type="hidden" name="id" value={p.id} />
          <label className="field">{t('titlePt')}<input name="title_pt" defaultValue={p.title_pt} required minLength={5} maxLength={160} /></label>
          <label className="field">{t('titleZh')}<input name="title_zh" defaultValue={p.title_zh ?? ''} maxLength={160} lang="zh" /></label>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-4">
            <label className="field">{t('price')}<input name="price" inputMode="decimal" defaultValue={Number(p.price_kz)} required /></label>
            <label className="field">{t('oldPrice')}<input name="old_price" inputMode="decimal" defaultValue={p.old_price_kz ? Number(p.old_price_kz) : ''} /></label>
            <label className="field">{t('stockQty')}<input name="stock" type="number" min={0} defaultValue={p.stock} required /></label>
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="bulky" defaultChecked={p.bulky} className="accent-ei-blue" /> {t('bulky')}</label>
          <label className="field">{t('descPt')}<textarea name="description_pt" rows={6} defaultValue={p.description_pt ?? ''} maxLength={5000} /></label>
          <label className="field">{t('descZh')}<textarea name="description_zh" rows={4} defaultValue={p.description_zh ?? ''} maxLength={5000} lang="zh" /></label>
          {canPublish && p.status !== 'draft' && (
            <fieldset className="flex gap-4 text-sm">
              <legend className="mb-1 font-semibold">{te('status')}</legend>
              <label className="flex items-center gap-2"><input type="radio" name="status" value="active" defaultChecked={p.status === 'active'} className="accent-ei-blue" /> {te('active')}</label>
              <label className="flex items-center gap-2"><input type="radio" name="status" value="paused" defaultChecked={p.status === 'paused'} className="accent-ei-blue" /> {te('paused')}</label>
            </fieldset>
          )}
          <button className="btn-primary self-start">{te('save')}</button>
        </form>
      </main>
    </>
  );
}
