import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link, redirect } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { PROVINCE_NAMES } from '@/lib/angola';
import { publicImageUrl } from '@/lib/products';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';
import { CheckoutForm } from './CheckoutForm';

export const metadata = { title: 'Finalizar compra' };

type Row = { qty: number; products: { id: string; seller_id: string; title_pt: string; title_zh: string | null; price_kz: number | string; bulky: boolean; product_images: { storage_path: string; position: number }[] } | null };

export default async function CheckoutPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('checkout');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: '/entrar?next=/checkout', locale });

  const [{ data: cart }, { data: s }] = await Promise.all([
    supabase.from('cart_items').select('qty,products(id,seller_id,title_pt,title_zh,price_kz,bulky,product_images(storage_path,position))').order('added_at'),
    supabase.from('platform_settings').select('ship_moto_kz,ship_car_kz,free_shipping_from_kz').eq('id', 1).single(),
  ]);
  const { data: addr } = await supabase.from('addresses').select('province,municipality,street,landmark,recipient,phone').eq('is_default', true).maybeSingle();
  const items = ((cart ?? []) as unknown as Row[]).filter((r) => r.products).map(({ qty, products: p }) => {
    const img = [...(p!.product_images ?? [])].sort((a, b) => a.position - b.position)[0];
    return { id: p!.id, sellerId: p!.seller_id, name: (locale === 'zh' && p!.title_zh) || p!.title_pt, qty, price: Number(p!.price_kz), bulky: p!.bulky, img: img ? publicImageUrl(img.storage_path) : '/img/earbuds-black.svg' };
  });

  return (
    <>
      <Header variant="simple" />
      <main className="mx-auto w-full max-w-[1100px] px-6 pb-14 pt-7">
        {items.length === 0 ? (
          <div className="card flex flex-col items-center gap-3 p-12 text-center"><span className="text-lg font-semibold">{t('empty')}</span><Link href="/">Ei</Link></div>
        ) : (
          <CheckoutForm
            items={items}
            provinces={PROVINCE_NAMES}
            address={addr ?? null}
            settings={{ moto: Number(s?.ship_moto_kz ?? 7000), car: Number(s?.ship_car_kz ?? 30000), freeFrom: Number(s?.free_shipping_from_kz ?? 300000) }}
          />
        )}
      </main>
    </>
  );
}
