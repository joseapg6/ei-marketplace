import { revalidatePath } from 'next/cache';
import { getLocale, getTranslations, setRequestLocale } from 'next-intl/server';
import { Link, redirect } from '@/i18n/routing';
import { Header } from '@/components/Header';
import { PROVINCE_NAMES } from '@/lib/angola';
import { createClient } from '@/lib/supabase/server';
import type { Locale } from '@/i18n/routing';

export const metadata = { title: 'Minha conta' };

async function saveProfile(formData: FormData) {
  'use server';
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from('profiles').update({
    full_name: String(formData.get('full_name') ?? '').trim().slice(0, 120) || null,
    phone: String(formData.get('phone') ?? '').replace(/\D/g, '').slice(0, 15) || null,
  }).eq('id', user.id);
  revalidatePath(`/${await getLocale()}/conta`);
}

async function addAddress(formData: FormData) {
  'use server';
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  const { count } = await supabase.from('addresses').select('id', { count: 'exact', head: true });
  const phone = String(formData.get('phone') ?? '').replace(/\D/g, '').replace(/^244/, '');
  const { error } = await supabase.from('addresses').insert({
    user_id: user.id,
    label: String(formData.get('label') ?? '').trim().slice(0, 40) || null,
    province: String(formData.get('province') ?? 'Luanda'),
    municipality: String(formData.get('municipality') ?? '').trim(),
    street: String(formData.get('street') ?? '').trim(),
    landmark: String(formData.get('landmark') ?? '').trim() || null,
    recipient: String(formData.get('recipient') ?? '').trim(),
    phone: /^9\d{8}$/.test(phone) ? phone : null,
    is_default: (count ?? 0) === 0,
  });
  if (error) console.error('[addAddress]', error.message);
  revalidatePath(`/${await getLocale()}/conta`);
}

async function makeDefault(formData: FormData) {
  'use server';
  const supabase = await createClient();
  const id = String(formData.get('id'));
  await supabase.from('addresses').update({ is_default: false }).eq('is_default', true);
  await supabase.from('addresses').update({ is_default: true }).eq('id', id);
  revalidatePath(`/${await getLocale()}/conta`);
}

async function removeAddress(formData: FormData) {
  'use server';
  const supabase = await createClient();
  await supabase.from('addresses').delete().eq('id', String(formData.get('id')));
  revalidatePath(`/${await getLocale()}/conta`);
}

export default async function AccountPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('account');
  const tc = await getTranslations('checkout');
  const th = await getTranslations('header');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect({ href: '/entrar?next=/conta', locale });
  const [{ data: profile }, { data: addresses }] = await Promise.all([
    supabase.from('profiles').select('full_name,phone').eq('id', user!.id).maybeSingle(),
    supabase.from('addresses').select('*').order('is_default', { ascending: false }).order('created_at'),
  ]);
  return (
    <>
      <Header />
      <main className="mx-auto flex w-full max-w-[1000px] flex-col gap-4 px-6 pb-14 pt-6">
        <h1 className="text-2xl font-semibold">{t('title')}</h1>
        <nav aria-label={t('links')} className="flex flex-wrap gap-3 text-sm font-semibold">
          <Link href="/pedidos" className="btn-soft">{th('orders')}</Link>
          <Link href="/favoritos" className="btn-soft">{th('favorites')}</Link>
          <Link href="/notificacoes" className="btn-soft">{th('notif')}</Link>
          <Link href="/vender" className="btn-soft">{th('sell')}</Link>
        </nav>

        <section className="card flex flex-col gap-4 p-6">
          <h2 className="text-lg font-semibold">{t('profile')}</h2>
          <form action={saveProfile} className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] items-end gap-4">
            <label className="field">{t('name')}<input name="full_name" defaultValue={profile?.full_name ?? ''} autoComplete="name" /></label>
            <label className="field">{t('phone')}<input name="phone" defaultValue={profile?.phone ?? ''} inputMode="tel" autoComplete="tel" /></label>
            <span className="text-sm text-neutral-600">{user!.email}</span>
            <button className="btn-primary justify-self-start">{t('save')}</button>
          </form>
        </section>

        <section className="card flex flex-col gap-4 p-6">
          <h2 className="text-lg font-semibold">{t('addresses')}</h2>
          {(addresses ?? []).length === 0 && <p className="text-sm text-neutral-600">{t('noAddresses')}</p>}
          <ul className="flex flex-col gap-3">
            {(addresses ?? []).map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-neutral-200 p-4 text-sm">
                <span>
                  <b>{a.label || a.recipient}</b>{a.is_default && <span className="ml-2 rounded bg-[#E6F7EE] px-1.5 py-0.5 text-xs font-semibold text-ei-green">{t('default')}</span>}<br />
                  {a.recipient} · {a.street}{a.landmark ? ` (${a.landmark})` : ''}, {a.municipality}, {a.province}{a.phone ? ` · +244 ${a.phone}` : ''}
                </span>
                <span className="flex gap-2">
                  {!a.is_default && <form action={makeDefault}><input type="hidden" name="id" value={a.id} /><button className="text-[13px] font-semibold text-ei-blue">{t('makeDefault')}</button></form>}
                  <form action={removeAddress}><input type="hidden" name="id" value={a.id} /><button className="text-[13px] font-semibold text-red-700">{t('delete')}</button></form>
                </span>
              </li>
            ))}
          </ul>
          <details className="rounded-md border border-neutral-200 p-4">
            <summary className="cursor-pointer font-semibold text-ei-blue">{t('addAddress')}</summary>
            <form action={addAddress} className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4">
              <label className="field">{t('label')}<input name="label" maxLength={40} /></label>
              <label className="field">{tc('province')}<select name="province" defaultValue="Luanda">{PROVINCE_NAMES.map((p) => <option key={p}>{p}</option>)}</select></label>
              <label className="field">{tc('municipality')}<input name="municipality" required minLength={2} /></label>
              <label className="field">{tc('street')}<input name="street" required minLength={3} /></label>
              <label className="field">{tc('landmark')}<input name="landmark" /></label>
              <label className="field">{tc('recipient')}<input name="recipient" required minLength={2} /></label>
              <label className="field">{t('phone')}<input name="phone" inputMode="numeric" pattern="9[0-9]{8}" maxLength={9} placeholder="9XX XXX XXX" /></label>
              <button className="btn-primary self-end justify-self-start">{t('save')}</button>
            </form>
          </details>
        </section>
      </main>
    </>
  );
}
