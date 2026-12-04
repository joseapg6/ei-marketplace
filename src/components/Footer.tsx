import { getTranslations } from 'next-intl/server';

export async function Footer() {
  const t = await getTranslations('footer');
  return (
    <footer className="mt-auto border-t border-neutral-200 bg-white px-6 py-5 text-[13px] text-neutral-600">
      <div className="mx-auto flex max-w-[1200px] flex-wrap justify-between gap-4 [&_a]:text-neutral-600">
        <span>© {new Date().getFullYear()} Ei</span>
        <span className="flex flex-wrap gap-4"><a href="#">{t('terms')}</a><a href="#">{t('privacy')}</a><a href="#">{t('access')}</a></span>
      </div>
    </footer>
  );
}
