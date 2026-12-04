import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, Text, View } from 'react-native';
import { BackHeader, Button, s } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { addToCart, firstImage, getProduct, title, type Product } from '@/lib/products';
import { C, kz } from '@/lib/theme';

export default function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang } = useI18n();
  const { session } = useAuth();
  const [p, setP] = useState<Product | null>(null);
  const [qty, setQty] = useState(1);
  useEffect(() => { getProduct(id).then(setP); }, [id]);
  if (!p) return <View style={s.screen}><BackHeader /></View>;

  const price = Number(p.price_kz);
  const old = p.old_price_kz ? Number(p.old_price_kz) : null;
  const img = firstImage(p);
  const add = async (thenCheckout: boolean) => {
    if (!session) { Alert.alert(t.product.loginFirst); return router.push('/entrar'); }
    await addToCart(p.id, qty);
    if (thenCheckout) router.push('/checkout'); else Alert.alert(t.product.added);
  };

  return (
    <View style={[s.screen, { backgroundColor: C.white }]}>
      <BackHeader />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
        <Text style={{ fontSize: 13, color: '#737373' }}>+{p.sold_count}</Text>
        <Text style={{ fontSize: 18, color: C.ink }}>{title(p, lang)}</Text>
        {img ? <Image source={{ uri: img }} style={{ width: '100%', aspectRatio: 1, borderRadius: 8 }} accessibilityLabel={title(p, lang)} /> : null}
        {old && old > price ? <Text style={{ color: '#737373', textDecorationLine: 'line-through' }}>{kz(old)}</Text> : null}
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'baseline' }}>
          <Text style={{ fontSize: 32, color: C.ink }}>{kz(price)}</Text>
          {old && old > price ? <Text style={{ fontSize: 16, color: C.green }}>{Math.round((1 - price / old) * 100)}% OFF</Text> : null}
        </View>
        <Text style={{ color: C.green, fontWeight: '600' }}>{p.bulky ? `${t.ship.car} · ${kz(30000)}` : `${t.ship.moto} · ${kz(7000)}`}</Text>
        <Text style={{ color: C.muted, fontSize: 13 }}>{t.ship.rule}</Text>
        <View style={[s.row, { borderWidth: 1, borderColor: C.line, borderRadius: 8, paddingHorizontal: 10 }]}>
          <Text>{t.product.qty}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Pressable accessibilityLabel="−" onPress={() => setQty(Math.max(1, qty - 1))} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 22, color: C.blue }}>−</Text></Pressable>
            <Text style={{ minWidth: 24, textAlign: 'center', fontWeight: '600' }}>{qty}</Text>
            <Pressable accessibilityLabel="+" onPress={() => setQty(Math.min(p.stock, qty + 1))} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 22, color: C.blue }}>+</Text></Pressable>
          </View>
        </View>
        <Button title={t.product.buy} onPress={() => add(true)} disabled={p.stock < 1} />
        <Button title={t.product.add} variant="soft" onPress={() => add(false)} disabled={p.stock < 1} />
        {p.sellers ? <Text style={{ color: C.ink }}>{p.sellers.store_name}{p.sellers.verified ? ` · ${t.product.store}` : ''}</Text> : null}
        <Text style={{ fontSize: 18, fontWeight: '600', marginTop: 8 }}>{t.product.desc}</Text>
        <Text style={{ fontSize: 15, lineHeight: 22, color: '#4D4D4D' }}>{(lang === 'zh' && p.description_zh) || p.description_pt}</Text>
      </ScrollView>
    </View>
  );
}
