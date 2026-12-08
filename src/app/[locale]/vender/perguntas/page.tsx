import { revalidatePath } from 'next/cache';
import { getLocale, getTranslations, setRequestLocale } from 'next-intl/server';
import { Link, redirect } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';
import { IconReply } from '@/components/icons';

export const metadata = { title: 'Perguntas' };

type Q = { id: number; question: string; answer: string | null; created_at: string; product_id: string; products: { title_pt: string; title_zh: string | null; seller_id: string } | null };

async function answer(formData: FormData) {
  'use server';
  const supabase = await createClient();
  const text = String(formData.get('answer') ?? '').trim().slice(0, 1000);
  if (text.length < 1) return;
  const { error } = await supabase.from('questions').update({ answer: text, answered_at: new Date().toISOString() }).eq('id', Number(formData.get('id'))).is('answer', null);
  if (error) console.error('[answer]', error.message);
  revalidatePath(`/${await getLocale()}/vender/perguntas`);
}

export default async function SellerQuestions({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('answers');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: '/entrar?next=/vender/perguntas', locale });
  const { data: seller } = await supabase.from('sellers').select('id').eq('user_id', user!.id).maybeSingle();
  if (!seller) redirect({ href: '/vender', locale });
  const { data } = await supabase.from('questions').select('id,question,answer,created_at,product_id,products!inner(title_pt,title_zh,seller_id)').eq('products.seller_id', seller!.id).order('created_at', { ascending: false }).limit(100);
  const qs = (data ?? []) as unknown as Q[];
  const open = qs.filter((q) => !q.answer);
  const done = qs.filter((q) => q.answer);
  const title = (q: Q) => (locale === 'zh' && q.products?.title_zh) || q.products?.title_pt;
  return (
    <>
      <Header variant="simple" />
      <main className="mx-auto flex w-full max-w-[1000px] flex-col gap-4 px-6 pb-14 pt-6">
        <nav className="flex flex-wrap gap-4 text-sm font-semibold"><Link href="/vender/anuncios">Anúncios</Link><Link href="/vender/vendas">Vendas</Link><Link href="/vender/perguntas">{t('title')}</Link><Link href="/vender/repasses">Repasses</Link></nav>
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        {open.length === 0 && <p className="card p-8 text-center">{t('empty')}</p>}
        {open.map((q) => (
          <article key={q.id} className="card flex flex-col gap-3 p-5">
            <Link href={`/produto/${q.product_id}`} className="text-sm">{title(q)}</Link>
            <p className="font-semibold">{q.question}</p>
            <form action={answer} className="flex flex-wrap gap-2">
              <input type="hidden" name="id" value={q.id} />
              <label className="sr-only" htmlFor={`a${q.id}`}>{t('answer')}</label>
              <input id={`a${q.id}`} name="answer" required maxLength={1000} placeholder={t('placeholder')} className="min-w-0 flex-[1_1_300px] rounded-md border border-neutral-300 p-3" />
              <button className="btn-primary">{t('answer')}</button>
            </form>
          </article>
        ))}
        {done.length > 0 && (
          <section className="card flex flex-col gap-3 p-5">
            <h2 className="font-semibold">{t('answered')}</h2>
            {done.map((q) => <p key={q.id} className="border-t border-neutral-100 pt-3 text-sm"><span className="text-neutral-500">{title(q)}</span><br />{q.question}<br /><span className="text-neutral-600"><IconReply className="mr-1 inline size-4 align-[-3px]" />{q.answer}</span></p>)}
          </section>
        )}
      </main>
    </>
  );
}
