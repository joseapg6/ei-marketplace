import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { BackHeader, Button, Card, Field, s } from '@/components/ui';
import { startPayment } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';
import { C, kz } from '@/lib/theme';

type Row = { qty: number; products: { price_kz: number | string; bulky: boolean; seller_id: string } | null };
type Ship = 'moto' | 'car' | 'pickup';
const ERRORS = ['bulky_requires_car', 'address_incomplete', 'invalid_phone', 'pickup_single_store_only', 'cart_empty', 'item_unavailable'] as const;

export default function Checkout() {
  const { t } = useI18n();
  const [rows, setRows] = useState<Row[]>([]);
  const [cfg, setCfg] = useState({ moto: 7000, car: 30000, freeFrom: 300000 });
  const [ship, setShip] = useState<Ship>('moto');
  const [pay, setPay] = useState<'gpo' | 'reference'>('gpo');
  const [addr, setAddr] = useState({ province: 'Luanda', municipality: '', street: '', landmark: '', recipient: '' });
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.from('cart_items').select('qty,products(price_kz,bulky,seller_id)').then(({ data }) => {
      const r = ((data ?? []) as unknown as Row[]).filter((x) => x.products);
      setRows(r);
      if (r.some((x) => x.products!.bulky)) setShip('car');
    });
    supabase.from('platform_settings').select('ship_moto_kz,ship_car_kz,free_shipping_from_kz').eq('id', 1).single().then(({ data }) => {
      if (data) setCfg({ moto: Number(data.ship_moto_kz), car: Number(data.ship_car_kz), freeFrom: Number(data.free_shipping_from_kz) });
    });
  }, []);

  const bulky = rows.some((r) => r.products!.bulky);
  const stores = new Set(rows.map((r) => r.products!.seller_id)).size;
  const subtotal = rows.reduce((a, r) => a + r.qty * Number(r.products!.price_kz), 0);
  const free = subtotal >= cfg.freeFrom;
  const fee = ship === 'pickup' || free ? 0 : ship === 'car' ? cfg.car : cfg.moto;

  const submit = async () => {
    setBusy(true); setError(null);
    const { data: orderId, error: e } = await supabase.rpc('create_order', {
      p_shipping: ship, p_payment: pay, p_address: addr, p_phone: pay === 'gpo' ? phone.replace(/\D/g, '').replace(/^244/, '') : null,
    });
    if (e || !orderId) { setError(ERRORS.find((k) => e?.message?.includes(k)) ?? 'generic'); setBusy(false); return; }
    try { await startPayment(orderId as string); } catch { /* retry is offered on the payment screen */ }
    setBusy(false);
    router.replace({ pathname: '/pagamento/[id]', params: { id: orderId as string } });
  };

  const opt = (on: boolean, disabled = false) => ({ borderWidth: on ? 2 : 1, borderColor: on ? C.blue : '#D9D9D9', borderRadius: 8, padding: 14, opacity: disabled ? 0.5 : 1, flexDirection: 'row' as const, justifyContent: 'space-between' as const, alignItems: 'center' as const, gap: 10 });
  const ships: { k: Ship; label: string; d?: string; price: number; disabled: boolean }[] = [
    { k: 'moto', label: t.checkout.moto, d: bulky ? t.checkout.motoBlocked : undefined, price: free ? 0 : cfg.moto, disabled: bulky },
    { k: 'car', label: t.checkout.car, price: free ? 0 : cfg.car, disabled: false },
    { k: 'pickup', label: t.checkout.pickup, d: stores > 1 ? t.checkout.pickupBlocked : undefined, price: 0, disabled: stores > 1 },
  ];

  return (
    <View style={s.screen}>
      <BackHeader />
      <ScrollView contentContainerStyle={{ padding: 10, gap: 10, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
        <Text style={[s.h1, { margin: 6 }]}>{t.checkout.title}</Text>
        {error ? <Text accessibilityRole="alert" style={{ backgroundColor: '#FDECEC', color: '#B3261E', padding: 12, borderRadius: 8 }}>{t.checkout.errors[error as keyof typeof t.checkout.errors]}</Text> : null}
        {ship !== 'pickup' ? (
          <Card>
            <Text style={{ fontSize: 16, fontWeight: '600' }}>1. {t.checkout.address}</Text>
            <Field label={t.checkout.province} value={addr.province} onChangeText={(v) => setAddr({ ...addr, province: v })} />
            <Field label={t.checkout.municipality} value={addr.municipality} onChangeText={(v) => setAddr({ ...addr, municipality: v })} />
            <Field label={t.checkout.street} value={addr.street} onChangeText={(v) => setAddr({ ...addr, street: v })} />
            <Field label={t.checkout.landmark} value={addr.landmark} onChangeText={(v) => setAddr({ ...addr, landmark: v })} />
            <Field label={t.checkout.recipient} value={addr.recipient} onChangeText={(v) => setAddr({ ...addr, recipient: v })} autoComplete="name" />
          </Card>
        ) : null}
        <Card>
          <Text style={{ fontSize: 16, fontWeight: '600' }}>2. {t.checkout.delivery}</Text>
          {ships.map((o) => (
            <Pressable key={o.k} disabled={o.disabled} onPress={() => setShip(o.k)} accessibilityRole="radio" accessibilityState={{ selected: ship === o.k, disabled: o.disabled }} style={opt(ship === o.k, o.disabled)}>
              <View style={{ flex: 1 }}><Text style={{ fontWeight: '600' }}>{o.label}</Text>{o.d ? <Text style={{ fontSize: 12, color: C.muted }}>{o.d}</Text> : null}</View>
              <Text style={{ fontWeight: '600', color: o.price ? C.ink : C.green }}>{o.price ? kz(o.price) : t.checkout.free}</Text>
            </Pressable>
          ))}
          <Text style={{ fontSize: 13, color: C.muted }}>{t.ship.rule}</Text>
        </Card>
        <Card>
          <Text style={{ fontSize: 16, fontWeight: '600' }}>3. {t.checkout.payment}</Text>
          {([['gpo', t.checkout.gpo, t.checkout.gpoD, 'MCX', '#E8590C'], ['reference', t.checkout.ref, t.checkout.refD, 'REF', C.navy]] as const).map(([k, label, d, icon, bg]) => (
            <Pressable key={k} onPress={() => setPay(k)} accessibilityRole="radio" accessibilityState={{ selected: pay === k }} style={[opt(pay === k), { justifyContent: 'flex-start' }]}>
              <View style={{ width: 40, height: 40, borderRadius: 8, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.white, fontSize: 11, fontWeight: '700' }}>{icon}</Text></View>
              <View style={{ flex: 1 }}><Text style={{ fontWeight: '600' }}>{label}</Text><Text style={{ fontSize: 12, color: C.muted }}>{d}</Text></View>
            </Pressable>
          ))}
          {pay === 'gpo' ? <Field label={`${t.checkout.phone} (+244)`} value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={9} placeholder="9XX XXX XXX" autoComplete="tel" /> : null}
          <Text style={{ fontSize: 12, color: '#737373' }}>{t.checkout.secure}</Text>
        </Card>
        <Card>
          <View style={s.row}><Text>{t.cart.products}</Text><Text>{kz(subtotal)}</Text></View>
          <View style={s.row}><Text>{t.cart.ship}</Text><Text style={{ fontWeight: '600', color: fee ? C.ink : C.green }}>{fee ? kz(fee) : t.checkout.free}</Text></View>
          <View style={s.row}><Text style={{ fontSize: 18, fontWeight: '700' }}>{t.checkout.total}</Text><Text style={{ fontSize: 18, fontWeight: '700' }}>{kz(subtotal + fee)}</Text></View>
          <Button title={`${t.checkout.pay} ${kz(subtotal + fee)}`} onPress={submit} disabled={busy || rows.length === 0} />
        </Card>
      </ScrollView>
    </View>
  );
}
