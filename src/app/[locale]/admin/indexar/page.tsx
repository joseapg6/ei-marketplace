import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link, redirect } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';
import { Reindex } from './Reindex';

export const metadata = { title: 'Busca por imagem — indexação' };

export default async function IndexPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: '/entrar?next=/admin/indexar', locale });
  const { data: admin } = await supabase.from('admins').select('user_id').eq('user_id', user!.id).maybeSingle();
  if (!admin) notFound();
  const zh = locale === 'zh';
  return (
    <>
      <Header variant="simple" />
      <main className="mx-auto flex w-full max-w-[900px] flex-col gap-4 px-6 pb-14 pt-6">
        <nav className="flex gap-4 text-sm font-semibold"><Link href="/admin/vendedores">Lojas</Link><Link href="/admin/pedidos">Pedidos</Link><Link href="/admin/repasses">Repasses</Link><Link href="/admin/indexar">{zh ? '以图搜物' : 'Busca por imagem'}</Link></nav>
        <h1 className="text-2xl font-semibold">{zh ? '以图搜物 — 图片索引' : 'Busca por imagem — indexar fotos'}</h1>
        <p className="text-sm text-neutral-600">{zh ? '为尚未处理的商品图片生成特征，使其可通过图片搜索找到。' : 'Prepara as fotos de produtos que ainda não estão na busca por imagem (anúncios antigos ou fotos que falharam).'}</p>
        <Reindex labels={zh ? { start: '开始索引', working: '已处理：', done: '完成，已处理图片：', none: '所有图片均已索引。' } : { start: 'Indexar fotos pendentes', working: 'Fotos processadas:', done: 'Concluído. Fotos processadas:', none: 'Todas as fotos já estão indexadas.' }} />
      </main>
    </>
  );
}
