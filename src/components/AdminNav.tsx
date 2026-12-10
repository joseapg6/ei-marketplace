import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/routing';

const ITEMS = ['vendas', 'vendedores', 'pedidos', 'repasses', 'banners', 'textos', 'indexar'] as const;

/** Navigation shared by every admin page. */
export async function AdminNav({ current }: { current: (typeof ITEMS)[number] | 'home' }) {
  const t = await getTranslations('cms.nav');
  return (
    <nav aria-label={t('label')} className="flex flex-wrap gap-x-5 gap-y-2 border-b border-neutral-200 pb-3 text-sm font-semibold">
      <Link href="/admin" aria-current={current === 'home' ? 'page' : undefined} className={current === 'home' ? 'text-ei-ink no-underline' : ''}>{t('home')}</Link>
      {ITEMS.map((i) => (
        <Link key={i} href={`/admin/${i}`} aria-current={current === i ? 'page' : undefined} className={current === i ? 'text-ei-ink no-underline' : ''}>{t(i)}</Link>
      ))}
    </nav>
  );
}
