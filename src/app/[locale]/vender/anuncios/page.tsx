import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link, redirect } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { kz } from '@/lib/format';
import { publicImageUrl } from '@/lib/products';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';
import { setProductStatus } from '../actions';
import { SellerStatus } from '../SellerStatus';
import { IconArrowRight } from '@/components/icons';

export const metadata = { title: 'Meus anúncios' };

type Row = {
  id: string; title_pt: string; title_zh: string | null; price_kz: number | string; stock: number; visits: number; sold_count: number;
  status: 'draft' | 'active' | 'paused'; product_images: { storage_path: string; position: number }[];
};

export default async function MyListings({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('seller');
  const te = await getTranslations('edit');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: '/entrar?next=/vender/anuncios', locale });
  const { data: seller } = await supabase.from('sellers').select('id,store_name,status,review_notes').eq('user_id', user!.id).maybeSingle();
  if (!seller) redirect({ href: '/vender', locale });

  const { data } = await supabase
    .from('products')
    .select('id,title_pt,title_zh,price_kz,stock,visits,sold_count,status,product_images(storage_path,position)')
    .eq('seller_id', seller!.id)
    .order('created_at', { ascending: false });
  const rows = (data ?? []) as unknown as Row[];
  const label = { active: t('active'), paused: t('paused'), draft: t('draftSt') };

  return (
    <>
      <Header variant="simple" />
      <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-4 px-6 pb-14 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><span className="text-[13px] text-neutral-600">{seller!.store_name}</span><h1 className="text-2xl font-semibold">{t('listingsTitle')}</h1></div>
          <span className="flex flex-wrap items-center gap-4 text-sm font-semibold"><Link href="/vender/vendas">Vendas</Link><Link href="/vender/perguntas">Perguntas</Link><Link href="/vender/repasses">Repasses</Link><Link href="/vender/anunciar" className="btn-primary">+ {t('newListing')}</Link></span>
        </div>
        {seller!.status !== 'active' && (
          <div className="flex flex-col gap-2"><SellerStatus status={seller!.status} notes={seller!.review_notes} /><Link href="/vender/documentos" className="text-sm">{t('goDocs')} <IconArrowRight className="inline size-4 align-[-3px]" /></Link></div>
        )}
        <section className="card overflow-x-auto">
          {rows.length === 0 ? (
            <p className="p-10 text-center text-neutral-600">{t('noListings')}</p>
          ) : (
            <table className="w-full min-w-[760px] border-collapse text-sm">
              <thead><tr className="text-left text-xs text-neutral-600">
                <th className="px-4 py-3 font-semibold">{t('colItem')}</th><th className="px-2 py-3 font-semibold">{t('colPrice')}</th><th className="px-2 py-3 font-semibold">{t('colStock')}</th>
                <th className="px-2 py-3 font-semibold">{t('colVisits')}</th><th className="px-2 py-3 font-semibold">{t('colSales')}</th><th className="px-2 py-3 font-semibold">{t('colStatus')}</th><th className="px-4 py-3"><span className="sr-only">—</span></th>
              </tr></thead>
              <tbody>
                {rows.map((r) => {
                  const img = [...r.product_images].sort((a, b) => a.position - b.position)[0];
                  const on = r.status === 'active';
                  return (
                    <tr key={r.id} className="border-t border-neutral-100">
                      <td className="px-4 py-3.5"><span className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={img ? publicImageUrl(img.storage_path) : '/img/earbuds-black.svg'} alt="" className="size-12 rounded-md object-cover" />
                        <Link href={`/produto/${r.id}`} className="text-ei-ink">{(locale === 'zh' && r.title_zh) || r.title_pt}</Link>
                      </span></td>
                      <td className="whitespace-nowrap px-2">{kz(r.price_kz)}</td>
                      <td className="px-2">{r.stock}</td><td className="px-2">{r.visits}</td><td className="px-2">{r.sold_count}</td>
                      <td className="px-2"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${on ? 'bg-[#E6F7EE] text-ei-green' : 'bg-neutral-100 text-neutral-600'}`}>{label[r.status]}</span></td>
                      <td className="flex items-center gap-2 px-4 py-3.5">
                        <Link href={`/vender/anuncios/${r.id}`} className="rounded-md px-3 py-2 text-[13px] font-semibold">{te('edit')}</Link>
                        {(on || seller!.status === 'active') && <form action={setProductStatus}>
                          <input type="hidden" name="id" value={r.id} />
                          <input type="hidden" name="status" value={on ? 'paused' : 'active'} />
                          <button className="rounded-md bg-ei-blue-soft px-3 py-2 text-[13px] font-semibold text-ei-blue">{on ? t('pause') : t('activate')}</button>
                        </form>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>
      </main>
    </>
  );
}
