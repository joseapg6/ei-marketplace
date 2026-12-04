import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { BackHeader, Button, Card, s } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';
import { C, kz } from '@/lib/theme';

type Sub = { id: string; status: string; net_kz: number | string; payout_id: string | null; orders: { number: string } | null };

export default function SellerPanel() {
  const { t } = useI18n();
  const { session } = useAuth();
  const [sellerId, setSellerId] = useState<string | null | undefined>(undefined);
  const [subs, setSubs] = useState<Sub[]>([]);
  const [received, setReceived] = useState(0);

  const load = useCallback(async () => {
    if (!session) return setSellerId(null);
    const { data: seller } = await supabase.from('sellers').select('id').eq('user_id', session.user.id).maybeSingle();
    setSellerId(seller?.id ?? null);
    if (!seller) return;
    const [{ data: os }, { data: po }] = await Promise.all([
      supabase.from('order_sellers').select('id,status,net_kz,payout_id,orders(number)').eq('seller_id', seller.id).neq('status', 'pending_payment').order('created_at', { ascending: false }).limit(100),
      supabase.from('payouts').select('amount_kz').eq('seller_id', seller.id).eq('status', 'paid'),
    ]);
    setSubs((os ?? []) as unknown as Sub[]);
    setReceived((po ?? []).reduce((a, p) => a + Number(p.amount_kz), 0));
  }, [session]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const markReady = async (id: string) => { await supabase.rpc('seller_mark_ready', { p_order_seller: id }); load(); };
  const toReceive = subs.filter((x) => !x.payout_id && ['paid', 'ready', 'collected', 'delivered'].includes(x.status)).reduce((a, x) => a + Number(x.net_kz), 0);
  const prep = subs.filter((x) => x.status === 'paid' || x.status === 'ready');

  return (
    <View style={s.screen}>
      <BackHeader />
      <ScrollView contentContainerStyle={{ padding: 10, gap: 10 }}>
        <Text style={[s.h1, { margin: 6 }]}>{t.seller.title}</Text>
        {sellerId === null ? <Card><Text>{t.seller.noStore}</Text></Card> : null}
        {sellerId ? (
          <>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {[[t.seller.toReceive, toReceive], [t.seller.received, received]].map(([l, v]) => (
                <View key={l as string} style={{ flex: 1, backgroundColor: C.white, borderRadius: 8, padding: 14, gap: 4 }}><Text style={{ fontSize: 12, color: C.muted }}>{l}</Text><Text style={{ fontSize: 19, fontWeight: '600' }}>{kz(v as number)}</Text></View>
              ))}
            </View>
            <Card>
              <Text style={{ fontSize: 16, fontWeight: '600' }}>{t.seller.prep}</Text>
              <Text style={{ fontSize: 13, color: C.muted }}>{t.seller.prepNote}</Text>
              {prep.length === 0 ? <Text style={{ color: C.muted }}>{t.seller.empty}</Text> : null}
              {prep.map((x) => (
                <View key={x.id} style={{ borderTopWidth: 1, borderTopColor: '#EDEDED', paddingTop: 10, gap: 8 }}>
                  <View style={s.row}><Text style={{ fontWeight: '700' }}>{x.orders?.number}</Text><Text style={{ fontSize: 12, fontWeight: '600', color: x.status === 'paid' ? '#B35C00' : C.blue }}>{t.seller.status[x.status]}</Text></View>
                  <Text style={{ color: C.muted }}>{t.seller.net}: <Text style={{ color: C.ink, fontWeight: '700' }}>{kz(x.net_kz)}</Text></Text>
                  {x.status === 'paid' ? <Button title={t.seller.markReady} onPress={() => markReady(x.id)} /> : null}
                </View>
              ))}
            </Card>
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}
