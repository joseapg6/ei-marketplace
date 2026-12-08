import Ionicons from '@expo/vector-icons/Ionicons';
import { Link, router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LangSwitch, ProductCard, s } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { addToCart, listActive, type Product } from '@/lib/products';
import { C } from '@/lib/theme';

const ICONS = [['pricetag', '#FFF4CC', '#B38600'], ['cut', '#E3EDFB', C.blue], ['storefront', '#E6F7EE', C.green], ['business', '#FDECEC', '#D93025'], ['construct', '#EFE9FB', '#6B4FBB'], ['basket', '#FFF0E0', '#E8590C']] as const;

export default function Home() {
  const { t } = useI18n();
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => { setLoading(true); setItems(await listActive()); setLoading(false); }, []);
  useEffect(() => { load(); }, [load]);

  const add = async (id: string) => {
    if (!session) return router.push('/entrar');
    if (await addToCart(id)) Alert.alert(t.product.added);
  };
  const left = items.filter((_, i) => i % 2 === 0);
  const right = items.filter((_, i) => i % 2 === 1);

  return (
    <View style={s.screen}>
      <View style={{ backgroundColor: C.yellow, paddingTop: insets.top + 8, paddingHorizontal: 14, paddingBottom: 10, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Link href="/mais" accessibilityLabel={t.tabs.more} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.navy, color: C.yellow, textAlign: 'center', lineHeight: 40, fontWeight: '700', overflow: 'hidden' }}>{(session?.user.email ?? 'E')[0].toUpperCase()}</Link>
          <Pressable onPress={() => router.push('/categorias')} accessibilityRole="search" style={{ flex: 1, height: 42, borderRadius: 21, backgroundColor: C.white, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 }}>
            <Ionicons name="search" size={18} color="#737373" /><Text style={{ flex: 1, color: '#737373', fontSize: 15 }}>{t.home.search}</Text><Pressable onPress={() => router.push('/busca-imagem')} accessibilityRole="button" accessibilityLabel={t.imageSearch.title} hitSlop={10}><Ionicons name="camera-outline" size={22} color={C.ink} /></Pressable>
          </Pressable>
          <Ionicons name="notifications-outline" size={24} color={C.ink} accessibilityLabel="Notificações" />
        </View>
        <View style={s.row}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Ionicons name="location-outline" size={18} color={C.ink} /><Text style={{ fontSize: 15, color: C.ink }}>{t.home.address}</Text></View>
          <LangSwitch />
        </View>
      </View>
      <ScrollView refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />} contentContainerStyle={{ paddingBottom: 24, gap: 14 }}>
        <Pressable onPress={() => router.push('/entrar')} style={{ marginHorizontal: 14, marginTop: 12, backgroundColor: C.navy, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: C.white, fontWeight: '600', fontSize: 15 }}><Text style={{ color: C.yellow }}>Ei+ </Text>{t.home.promo}</Text><Ionicons name="chevron-forward" size={18} color={C.white} />
        </Pressable>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingHorizontal: 14 }}>
          {t.home.icons.map((label, i) => (
            <Pressable key={label} onPress={() => router.push('/categorias')} style={{ width: 72, alignItems: 'center', gap: 6 }}>
              <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: ICONS[i][1], alignItems: 'center', justifyContent: 'center' }}><Ionicons name={ICONS[i][0]} size={26} color={ICONS[i][2]} /></View>
              <Text style={{ fontSize: 13, color: C.ink, textAlign: 'center' }}>{label}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {items.length === 0 && !loading ? <Text style={{ textAlign: 'center', padding: 30, color: C.muted }}>{t.home.empty}</Text> : null}
        <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 10 }}>
          {[left, right].map((col, c) => (
            <View key={c} style={{ flex: 1, gap: 10 }}>
              {col.map((p, i) => <ProductCard key={p.id} p={p} badge={c === 0 && i === 0 ? t.home.best : undefined} onAdd={() => add(p.id)} />)}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
