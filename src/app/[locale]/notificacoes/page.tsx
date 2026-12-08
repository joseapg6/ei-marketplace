import { revalidatePath } from 'next/cache';
import { getLocale, getTranslations, setRequestLocale } from 'next-intl/server';
import { Link, redirect } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';

export const metadata = { title: 'Notificações' };

async function markAllRead() {
  'use server';
  const supabase = await createClient();
  await supabase.from('notifications').update({ read_at: new Date().toISOString() }).is('read_at', null);
  revalidatePath(`/${await getLocale()}/notificacoes`);
}

export default async function NotificationsPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('notif');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: '/entrar?next=/notificacoes', locale });
  const { data } = await supabase.from('notifications').select('id,title_pt,title_zh,link,read_at,created_at').order('created_at', { ascending: false }).limit(100);
  const items = data ?? [];
  const fmt = new Intl.DateTimeFormat(locale === 'zh' ? 'zh-CN' : 'pt-AO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Africa/Luanda' });
  const hasUnread = items.some((n) => !n.read_at);
  return (
    <>
      <Header />
      <main className="mx-auto flex w-full max-w-[800px] flex-col gap-4 px-6 pb-14 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold">{t('title')}</h1>
          {hasUnread && <form action={markAllRead}><button className="btn-soft">{t('markAll')}</button></form>}
        </div>
        {items.length === 0 && <p className="card p-10 text-center">{t('empty')}</p>}
        <ul className="card flex flex-col divide-y divide-neutral-100">
          {items.map((n) => {
            const text = (locale === 'zh' ? n.title_zh : n.title_pt) as string;
            const body = (
              <span className="flex items-start gap-3 px-5 py-4">
                <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${n.read_at ? 'bg-transparent' : 'bg-ei-blue'}`} aria-hidden="true" />
                <span className="flex flex-col gap-1"><span className={n.read_at ? 'text-neutral-600' : 'font-semibold'}>{text}</span><span className="text-xs text-neutral-500">{fmt.format(new Date(n.created_at))}</span></span>
              </span>
            );
            return <li key={n.id}>{n.link ? <Link href={n.link} className="block text-ei-ink no-underline hover:bg-neutral-50">{body}</Link> : body}</li>;
          })}
        </ul>
      </main>
    </>
  );
}
