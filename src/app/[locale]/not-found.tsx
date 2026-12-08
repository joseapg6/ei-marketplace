import { getLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { Header } from '@/components/Header';

export default async function NotFound() {
  const zh = (await getLocale()) === 'zh';
  return (
    <>
      <Header />
      <main className="mx-auto flex w-full max-w-[700px] flex-col items-center gap-4 px-6 py-20 text-center">
        <h1 className="text-2xl font-semibold">{zh ? '页面不存在' : 'Página não encontrada'}</h1>
        <p className="text-neutral-600">{zh ? '该商品或页面可能已被删除或链接有误。' : 'O produto ou a página pode ter sido removido, ou o link está incorreto.'}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn-primary">{zh ? '返回首页' : 'Voltar ao início'}</Link>
          <Link href="/busca" className="btn-soft">{zh ? '搜索商品' : 'Buscar produtos'}</Link>
        </div>
      </main>
    </>
  );
}
