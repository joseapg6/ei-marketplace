import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { BackHeader, Button, Card, s } from '@/components/ui';
import { paymentStatus, startPayment, type PaymentView } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { C, kz } from '@/lib/theme';

export default function Payment() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, lang } = useI18n();
  const [v, setV] = useState<PaymentView | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const refresh = useCallback(async () => { try { setV(await paymentStatus(id)); } catch { /* keep last state */ } }, [id]);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => {
    if (!v || v.orderStatus !== 'pending_payment') return;
    const timer = setInterval(refresh, 4000);
    return () => clearInterval(timer);
  }, [v, refresh]);

  const retry = async () => { setBusy(true); try { setV(await startPayment(id)); } finally { setBusy(false); } };
  if (!v) return <View style={s.screen}><BackHeader /><ActivityIndicator style={{ marginTop: 40 }} /></View>;

  const due = v.dueAt ? new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'pt-AO', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Africa/Luanda' }).format(new Date(v.dueAt)) : '—';
  const paid = v.orderStatus === 'paid' || v.orderStatus === 'delivered';
  const closed = v.orderStatus === 'expired' || v.orderStatus === 'cancelled';

  return (
    <View style={s.screen}>
      <BackHeader />
      <ScrollView contentContainerStyle={{ padding: 12 }}>
        <Card>
          <View accessibilityLiveRegion="polite" style={{ alignItems: 'center', gap: 12 }}>
            <Text style={{ fontSize: 18, fontWeight: '600' }}>{t.payment.title} {v.orderNumber}</Text>
            {paid ? (
              <>
                <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.white, fontSize: 30 }}>✓</Text></View>
                <Text style={{ fontSize: 18, fontWeight: '700' }}>{t.payment.paid}</Text>
                <Text style={{ color: C.muted }}>{t.payment.paidD}</Text>
                <Button title={t.payment.orders} onPress={() => router.replace('/compras')} />
              </>
            ) : closed ? (
              <Text style={{ fontSize: 16, fontWeight: '600', textAlign: 'center' }}>{t.payment.expired}</Text>
            ) : v.method === 'reference' && v.reference ? (
              <>
                <Text style={{ fontSize: 17, fontWeight: '700' }}>{t.payment.refTitle}</Text>
                <View style={{ alignSelf: 'stretch', borderWidth: 1, borderColor: C.line, borderRadius: 8, padding: 16, gap: 10 }}>
                  <View style={s.row}><Text style={{ color: C.muted }}>{t.payment.entity}</Text><Text selectable style={{ fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{v.entity ?? '—'}</Text></View>
                  <View style={s.row}><Text style={{ color: C.muted }}>{t.payment.reference}</Text><Text selectable style={{ fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{v.reference.replace(/(\d{3})(?=\d)/g, '$1 ')}</Text></View>
                  <View style={s.row}><Text style={{ color: C.muted }}>{t.payment.amount}</Text><Text style={{ fontSize: 20, fontWeight: '700' }}>{kz(v.totalKz)}</Text></View>
                  <View style={s.row}><Text style={{ color: C.muted }}>{t.payment.due}</Text><Text>{due}</Text></View>
                </View>
                <Text style={{ fontSize: 13, color: C.muted, textAlign: 'center' }}>{t.payment.refHelp}</Text>
                <Button variant="soft" title={copied ? t.payment.copied : t.payment.copy} onPress={async () => { await Clipboard.setStringAsync(v.reference!); setCopied(true); }} />
                <Text style={{ fontSize: 13, color: '#737373' }}>{t.payment.checking}</Text>
              </>
            ) : v.method === 'gpo' && v.paymentStatus === 'pending' ? (
              <>
                <View style={{ width: 64, height: 64, borderRadius: 16, backgroundColor: '#E8590C', alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.white, fontWeight: '700' }}>MCX</Text></View>
                <Text style={{ fontSize: 17, fontWeight: '700' }}>{t.payment.gpoWait}</Text>
                <Text style={{ color: C.muted, textAlign: 'center' }}>{t.payment.gpoD} {v.phone ?? ''} · {kz(v.totalKz)}</Text>
                <ActivityIndicator />
                <Text style={{ fontSize: 13, color: '#737373' }}>{t.payment.checking}</Text>
                <Button variant="soft" title={t.payment.resend} onPress={retry} disabled={busy} />
              </>
            ) : (
              <>
                <Text style={{ fontSize: 16, fontWeight: '600' }}>{t.payment.failed}</Text>
                <Button title={t.payment.retry} onPress={retry} disabled={busy} />
              </>
            )}
          </View>
        </Card>
      </ScrollView>
    </View>
  );
}
