'use client';

import { useActionState, useState } from 'react';
import { useTranslations } from 'next-intl';
import { kz } from '@/lib/format';
import { placeOrder, type CheckoutState } from './actions';

type Item = { id: string; name: string; qty: number; price: number; img: string; bulky: boolean; sellerId: string };
type Settings = { moto: number; car: number; freeFrom: number };

type Addr = { province: string; municipality: string; street: string; landmark: string | null; recipient: string; phone: string | null };

export function CheckoutForm({ items, settings, provinces, address }: { items: Item[]; settings: Settings; provinces: readonly string[]; address: Addr | null }) {
  const ta = useTranslations('account');
  const t = useTranslations('checkout');
  const [state, action, pending] = useActionState<CheckoutState, FormData>(placeOrder, {});
  const anyBulky = items.some((i) => i.bulky);
  const stores = new Set(items.map((i) => i.sellerId)).size;
  const [ship, setShip] = useState<'moto' | 'car' | 'pickup'>(anyBulky ? 'car' : 'moto');
  const [pay, setPay] = useState<'gpo' | 'reference'>('gpo');

  const subtotal = items.reduce((a, i) => a + i.qty * i.price, 0);
  const free = subtotal >= settings.freeFrom;
  const fee = ship === 'pickup' || free ? 0 : ship === 'car' ? settings.car : settings.moto;
  const total = subtotal + fee;

  const ships = [
    { k: 'moto' as const, t: t('moto'), d: anyBulky ? t('motoBlocked') : t('motoD'), price: free ? 0 : settings.moto, disabled: anyBulky },
    { k: 'car' as const, t: t('car'), d: t('carD'), price: free ? 0 : settings.car, disabled: false },
    { k: 'pickup' as const, t: t('pickup'), d: stores > 1 ? t('pickupBlocked') : t('pickupD'), price: 0, disabled: stores > 1 },
  ];
  const opt = (on: boolean, disabled = false) =>
    `flex w-full items-center justify-between gap-3 rounded-lg bg-white p-4 text-left ${on ? 'border-2 border-ei-blue' : 'border border-neutral-300'} ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`;

  return (
    <form action={action} className="flex w-full flex-wrap items-start gap-5 pb-28 md:pb-0">
      {/* Título e erro ocupam a linha toda, para as duas colunas começarem na mesma altura */}
      <div className="-mb-1 flex basis-full flex-col gap-4">
        <h1 className="text-[26px] font-semibold">{t('title')}</h1>
        {state.error && <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">{t(`errors.${state.error}`)}</p>}
      </div>
      <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">

        {ship !== 'pickup' && (
          <section className="card flex flex-col gap-3.5 p-6">
            <h2 className="text-lg font-semibold">1. {t('address')}</h2>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-3.5">
              <label className="field">{t('province')}<select name="province" defaultValue={address?.province ?? 'Luanda'}>{provinces.map((p) => <option key={p}>{p}</option>)}</select></label>
              <label className="field">{t('municipality')}<input name="municipality" required autoComplete="address-level2" defaultValue={address?.municipality ?? ''} /></label>
              <label className="field">{t('street')}<input name="street" required autoComplete="street-address" defaultValue={address?.street ?? ''} /></label>
              <label className="field">{t('landmark')}<input name="landmark" defaultValue={address?.landmark ?? ''} /></label>
              <label className="field">{t('recipient')}<input name="recipient" required autoComplete="name" defaultValue={address?.recipient ?? ''} /></label>
            </div>
            {!address && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="save_address" defaultChecked className="accent-ei-blue" /> {ta('saveAddress')}</label>}
          </section>
        )}

        <section className="card flex flex-col gap-3.5 p-6">
          <h2 className="text-lg font-semibold">2. {t('delivery')}</h2>
          {ships.map((o) => (
            <label key={o.k} className={opt(ship === o.k, o.disabled)}>
              <span className="flex items-center gap-3">
                <input type="radio" name="shipping" value={o.k} checked={ship === o.k} disabled={o.disabled} onChange={() => setShip(o.k)} className="accent-ei-blue" />
                <span className="flex flex-col gap-0.5"><span className="font-semibold">{o.t}</span><span className="text-[13px] text-neutral-600">{o.d}</span></span>
              </span>
              <span className={`whitespace-nowrap font-semibold ${o.price === 0 ? 'text-ei-green' : ''}`}>{o.price === 0 ? t('free') : kz(o.price)}</span>
            </label>
          ))}
          <p className="text-[13px] text-neutral-600">{t('shipRule', { min: kz(settings.freeFrom) })}</p>
        </section>

        <section className="card flex flex-col gap-3.5 p-6">
          <h2 className="text-lg font-semibold">3. {t('payment')}</h2>
          {([['gpo', t('gpo'), t('gpoD'), 'MCX', 'bg-orange-600'], ['reference', t('ref'), t('refD'), 'REF', 'bg-ei-navy']] as const).map(([k, title, d, icon, bg]) => (
            <label key={k} className={opt(pay === k)}>
              <span className="flex items-center gap-3.5">
                <input type="radio" name="payment" value={k} checked={pay === k} onChange={() => setPay(k)} className="accent-ei-blue" />
                <span className={`flex size-11 items-center justify-center rounded-lg text-xs font-bold text-white ${bg}`}>{icon}</span>
                <span className="flex flex-col gap-0.5"><span className="font-semibold">{title}</span><span className="text-[13px] text-neutral-600">{d}</span></span>
              </span>
            </label>
          ))}
          {pay === 'gpo' && (
            <label className="field max-w-[320px]">{t('phone')}
              <span className="flex overflow-hidden rounded-md border border-neutral-400">
                <span className="bg-neutral-100 px-3 py-3 text-[15px] text-neutral-700">+244</span>
                <input name="phone" inputMode="numeric" pattern="9[0-9]{8}" maxLength={9} required placeholder="9XX XXX XXX" defaultValue={address?.phone ?? ''} className="min-w-0 flex-1 !border-0 !outline-none" />
              </span>
              <span className="text-xs text-neutral-500">{t('phoneHelp')}</span>
            </label>
          )}
          <p className="text-xs text-neutral-500">{t('secure')}</p>
        </section>
      </div>

      {/* Desktop: one card (summary + total + Pagar). It floats at the bottom of the screen while
          scrolling and rests at the end of the column, level with the last checkout block. */}
      <aside className="flex max-w-[380px] flex-[1_1_300px] flex-col self-stretch">
        <div className="card flex flex-col gap-3.5 p-6 md:sticky md:top-4 md:z-10 md:shadow-[0_2px_12px_rgba(0,0,0,0.12)]">
          <h2 className="text-lg font-semibold">{t('summary')}</h2>
          <div className="flex max-h-[30vh] flex-col gap-3.5 overflow-y-auto">
            {items.map((i) => (
              <div key={i.id} className="flex items-center gap-2.5 text-[13px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={i.img} alt="" className="size-11 rounded-md object-cover" />
                <span className="flex-1">{i.name} <span className="text-neutral-500">× {i.qty}</span></span>
                <span>{kz(i.qty * i.price)}</span>
              </div>
            ))}
          </div>
          <div className="flex justify-between border-t border-neutral-100 pt-3"><span>{t('products')}</span><span>{kz(subtotal)}</span></div>
          <div className="flex justify-between"><span>{t('ship')}</span><span className={`font-semibold ${fee === 0 ? 'text-ei-green' : ''}`}>{fee === 0 ? t('free') : kz(fee)}</span></div>
          <div className="flex justify-between border-t border-neutral-100 pt-3 text-xl font-semibold"><span>{t('total')}</span><span>{kz(total)}</span></div>
          <button className="btn-primary hidden md:flex" disabled={pending}>{t('pay')} {kz(total)}</button>
          <span className="text-center text-xs text-neutral-500">{t('terms')}</span>
        </div>
      </aside>
      {/* Phones: total and "Pagar" fixed at the bottom of the screen. */}
      <div className="fixed inset-x-0 bottom-0 z-20 flex items-center gap-3 border-t border-neutral-200 bg-white px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 shadow-[0_-2px_8px_rgba(0,0,0,0.08)] md:hidden">
        <span className="flex flex-col leading-tight"><span className="text-xs text-neutral-600">{t('total')}</span><span className="text-lg font-semibold">{kz(total)}</span></span>
        <button className="btn-primary flex-1" disabled={pending}>{t('pay')}</button>
      </div>
    </form>
  );
}
