import { PhotosInput } from './PhotosInput';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link, redirect } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';
import { createProduct } from '../actions';

export const metadata = { title: 'Anunciar' };

export default async function NewListing({ params, searchParams }: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ e?: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { e } = await searchParams;
  const t = await getTranslations('seller');
  const ta = await getTranslations('auth');
  const tc = await getTranslations('common');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: '/entrar?next=/vender/anunciar', locale });
  const { data: seller } = await supabase.from('sellers').select('id,status').eq('user_id', user!.id).maybeSingle();
  const { data: cats } = await supabase.from('categories').select('id,name_pt,name_zh').order('position');

  if (!seller) {
    return (
      <>
        <Header variant="simple" />
        <main className="mx-auto w-full max-w-[860px] px-6 py-10">
          <div className="card flex flex-wrap items-center justify-between gap-3 p-6"><span>{t('needSeller')}</span><Link href="/vender" className="btn-primary">{t('create')}</Link></div>
        </main>
      </>
    );
  }

  const section = 'card flex flex-col gap-4 p-6';
  return (
    <>
      <Header variant="simple" />
      <main className="mx-auto flex w-full max-w-[900px] flex-col gap-4 px-6 pb-14 pt-9">
        <h1 className="text-center text-[28px] font-semibold">✦ {t('newTitle')}</h1>
        <form action={createProduct} encType="multipart/form-data" className="flex flex-col gap-4">
          {e && <p role="alert" className="rounded bg-red-50 px-3 py-2 text-sm text-red-700">{ta('error')}</p>}
          {seller.status !== 'active' && <p role="status" className="rounded bg-[#FFF3B0] px-3 py-2 text-sm text-[#6B5600]">{t('draftOnly')}</p>}
          <section className={section}>
            <label className="field">{t('titlePt')}<input name="title_pt" required minLength={5} maxLength={160} /></label>
            <label className="field">{t('titleZh')}<input name="title_zh" maxLength={160} lang="zh" /></label>
            <label className="field">{t('category')}
              <select name="category_id" defaultValue="">
                <option value="">—</option>
                {(cats ?? []).map((c) => <option key={c.id} value={c.id}>{locale === 'zh' ? c.name_zh : c.name_pt}</option>)}
              </select>
            </label>
          </section>
          <section className={section}>
            <PhotosInput label={t('photos')} indexing={t('photosIndexing')} ready={t('photosReady')} />
          </section>
          <section className={section}>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
              <label className="field">{t('brand')}<input name="brand" maxLength={80} /></label>
              <label className="field">{t('model')}<input name="model" maxLength={80} /></label>
              <label className="field">{t('color')}<input name="color" maxLength={40} /></label>
            </div>
            <fieldset className="flex gap-3">
              <legend className="mb-2 text-sm font-semibold">{t('condition')}</legend>
              {(['new', 'used'] as const).map((c) => (
                <label key={c} className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-300 px-4 has-[:checked]:border-2 has-[:checked]:border-ei-blue">
                  <input type="radio" name="condition" value={c} defaultChecked={c === 'new'} className="accent-ei-blue" /> {tc(c)}
                </label>
              ))}
            </fieldset>
          </section>
          <section className={section}>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
              <label className="field">{t('price')}<input name="price" inputMode="decimal" required placeholder="0" /></label>
              <label className="field">{t('oldPrice')}<input name="old_price" inputMode="decimal" /></label>
              <label className="field">{t('stockQty')}<input name="stock" type="number" min={0} defaultValue={1} required /></label>
              <label className="field">{t('sku')}<input name="sku" maxLength={60} /></label>
            </div>
          </section>
          <section className={section}>
            <fieldset className="flex flex-wrap gap-3">
              <legend className="mb-2 text-sm font-semibold">{t('shipping')}</legend>
              {(['ei', 'arrange'] as const).map((m) => (
                <label key={m} className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-300 px-4 has-[:checked]:border-2 has-[:checked]:border-ei-blue">
                  <input type="radio" name="shipping_mode" value={m} defaultChecked={m === 'ei'} className="accent-ei-blue" /> {m === 'ei' ? t('shipEi') : t('shipArrange')}
                </label>
              ))}
            </fieldset>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="bulky" className="accent-ei-blue" /> {t('bulky')}</label>
            <fieldset className="flex flex-wrap gap-3">
              <legend className="mb-2 text-sm font-semibold">{t('type')}</legend>
              {(['classic', 'premium'] as const).map((m) => (
                <label key={m} className="flex min-h-11 items-center gap-2 rounded-md border border-neutral-300 px-4 has-[:checked]:border-2 has-[:checked]:border-ei-blue">
                  <input type="radio" name="listing_type" value={m} defaultChecked={m === 'premium'} className="accent-ei-blue" /> {t(m)}
                </label>
              ))}
            </fieldset>
          </section>
          <section className={section}>
            <label className="field">{t('descPt')}<textarea name="description_pt" rows={5} maxLength={5000} /></label>
            <label className="field">{t('descZh')}<textarea name="description_zh" rows={4} maxLength={5000} lang="zh" /></label>
          </section>
          <div className="flex flex-wrap justify-end gap-3">
            <button name="intent" value="draft" className="btn-soft">{t('draft')}</button>
            <button name="intent" value="publish" className="btn-primary">{t('publish')}</button>
          </div>
        </form>
      </main>
    </>
  );
}
