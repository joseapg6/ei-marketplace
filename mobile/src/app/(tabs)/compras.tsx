import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { BackHeader, Button, Card, s } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';
import { C, kz } from '@/lib/theme';

type Order = { id: string; number: string; status: string; total_kz: number | string; created_at: string; order_items: { qty: number; products: { title_pt: string; title_zh: string | null } | null }[] };

const COLORS: Record<string, [string, string]> = { pending_payment: ['#FFF4E5', '#B35C00'], paid: ['#E6F7EE', C.green], delivered: ['#F0F0F0', C.muted] };

export default function Orders() {
  const { t, lang } = useI18n();
  const { session } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  useFocusEffect(useCallback(() => {
    if (!session) return;
    supabase.from('orders').select('id,number,status,total_kz,created_at,order_items(qty,products(title_pt,title_zh))')
      .eq('buyer_id', session.user.id).order('created_at', { ascending: false }).limit(50)
      .then(({ data }) => setOrders((data ?? []) as unknown as Order[]));
  }, [session]));

  return (
    <View style={s.screen}>
      <BackHeader />
      <FlatList
        data={orders}
        keyExtractor={(o) => o.id}
        contentContainerStyle={{ padding: 10, gap: 10 }}
        ListHeaderComponent={<Text style={[s.h1, { margin: 6 }]}>{t.orders.title}</Text>}
        ListEmptyComponent={session ? <Text style={{ textAlign: 'center', padding: 30, color: C.muted }}>{t.orders.empty}</Text> : <Button title={t.more.login} onPress={() => router.push('/entrar')} />}
        renderItem={({ item: o }) => {
          const [bg, fg] = COLORS[o.status] ?? ['#F0F0F0', C.muted];
          return (
            <Card>
              <View style={s.row}><Text style={{ fontWeight: '700' }}>{o.number}</Text><Text style={{ backgroundColor: bg, color: fg, fontSize: 12, fontWeight: '600', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, overflow: 'hidden' }}>{t.orders.status[o.status] ?? o.status}</Text></View>
              <Text style={{ color: C.ink }}>{o.order_items.map((i) => `${(lang === 'zh' && i.products?.title_zh) || i.products?.title_pt} × ${i.qty}`).join(' · ')}</Text>
              <View style={s.row}>
                <Text>{t.orders.total}: <Text style={{ fontWeight: '700' }}>{kz(o.total_kz)}</Text></Text>
                <Text onPress={() => router.push({ pathname: '/pagamento/[id]', params: { id: o.id } })} style={{ color: C.blue, fontWeight: '600', padding: 6 }}>{o.status === 'pending_payment' ? t.orders.pay : t.orders.see}</Text>
              </View>
            </Card>
          );
        }}
      />
    </View>
  );
}
