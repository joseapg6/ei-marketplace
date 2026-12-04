import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import { BackHeader, Button, Card, s } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { firstImage, title, type Product } from '@/lib/products';
import { supabase } from '@/lib/supabase';
import { C, kz } from '@/lib/theme';

type Row = { qty: number; products: Product | null };

export default function Cart() {
  const { t, lang } = useI18n();
  const { session } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);

  const load = useCallback(async () => {
    if (!session) return setRows([]);
    const { data } = await supabase.from('cart_items').select('qty,products(id,title_pt,title_zh,price_kz,stock,bulky,seller_id,product_images(storage_path,position))').order('added_at');
    setRows(((data ?? []) as unknown as Row[]).filter((r) => r.products));
  }, [session]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const change = async (id: string, qty: number) => {
    if (qty < 1) await supabase.from('cart_items').delete().eq('product_id', id);
    else await supabase.from('cart_items').update({ qty: Math.min(99, qty) }).eq('product_id', id);
    load();
  };
  const subtotal = rows.reduce((a, r) => a + r.qty * Number(r.products!.price_kz), 0);

  return (
    <View style={s.screen}>
      <BackHeader />
      <ScrollView contentContainerStyle={{ padding: 10, gap: 10 }}>
        <Text style={[s.h1, { margin: 6 }]}>{t.cart.title}</Text>
        {!session ? <Button title={t.more.login} onPress={() => router.push('/entrar')} /> : null}
        {session && rows.length === 0 ? <Text style={{ textAlign: 'center', padding: 30, color: C.muted }}>{t.cart.empty}</Text> : null}
        {rows.map(({ qty, products: p }) => (
          <Card key={p!.id}>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {firstImage(p!) ? <Image source={{ uri: firstImage(p!)! }} style={{ width: 72, height: 72, borderRadius: 6 }} /> : null}
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={{ fontSize: 14, color: C.ink }}>{title(p!, lang)}</Text>
                <View style={s.row}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#D9D9D9', borderRadius: 6 }}>
                    <Pressable accessibilityLabel="−" onPress={() => change(p!.id, qty - 1)} style={{ width: 44, height: 40, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 18, color: C.blue }}>−</Text></Pressable>
                    <Text style={{ minWidth: 20, textAlign: 'center' }}>{qty}</Text>
                    <Pressable accessibilityLabel="+" disabled={qty >= p!.stock} onPress={() => change(p!.id, qty + 1)} style={{ width: 44, height: 40, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 18, color: C.blue }}>+</Text></Pressable>
                  </View>
                  <Text style={{ fontSize: 17 }}>{kz(qty * Number(p!.price_kz))}</Text>
                </View>
                <Text onPress={() => change(p!.id, 0)} style={{ color: C.blue, fontWeight: '600', paddingVertical: 4 }}>{t.cart.remove}</Text>
              </View>
            </View>
          </Card>
        ))}
        {rows.length > 0 ? (
          <Card>
            <View style={s.row}><Text>{t.cart.products}</Text><Text>{kz(subtotal)}</Text></View>
            <View style={s.row}><Text>{t.cart.ship}</Text><Text style={{ color: C.muted }}>{t.cart.shipCalc}</Text></View>
            <Text style={{ fontSize: 13, color: C.muted }}>{t.ship.rule}</Text>
            <Button title={t.cart.go} onPress={() => router.push('/checkout')} />
          </Card>
        ) : null}
      </ScrollView>
    </View>
  );
}
