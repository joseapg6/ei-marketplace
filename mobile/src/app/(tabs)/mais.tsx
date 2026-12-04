import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LangSwitch, s } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';

const SITE = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '');

export default function More() {
  const { t, lang } = useI18n();
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const groups: { title: string; items: { label: string; go: () => void }[] }[] = [
    { title: t.more.shopping, items: [{ label: t.more.myOrders, go: () => router.push('/compras' as Href) }] },
    { title: t.more.sell, items: [
      // Store onboarding (NIF + documents upload) is done on the website, same account.
      { label: t.more.openStore, go: () => Linking.openURL(`${SITE}/${lang}/vender`) },
      { label: t.more.panel, go: () => router.push('/vendedor') },
    ] },
    { title: t.more.help, items: session ? [{ label: t.more.logout, go: () => supabase.auth.signOut() }] : [{ label: t.more.login, go: () => router.push('/entrar') }] },
  ];
  return (
    <View style={s.screen}>
      <View style={{ backgroundColor: C.yellow, paddingTop: insets.top + 16, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.yellow, fontSize: 22, fontWeight: '700' }}>{(session?.user.email ?? 'E')[0].toUpperCase()}</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 18, fontWeight: '700' }}>{session ? t.more.hello : t.more.guest}</Text>
          {session ? <Text style={{ color: C.muted }}>{session.user.email}</Text> : <Text onPress={() => router.push('/entrar')} style={{ color: C.blue }}>{t.more.login}</Text>}
        </View>
        <LangSwitch />
      </View>
      <ScrollView contentContainerStyle={{ padding: 10, gap: 10 }}>
        {groups.map((g) => (
          <View key={g.title} style={{ backgroundColor: C.white, borderRadius: 8 }}>
            <Text style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6, fontSize: 13, color: '#737373', fontWeight: '600' }}>{g.title.toUpperCase()}</Text>
            {g.items.map((i) => (
              <Pressable key={i.label} onPress={i.go} accessibilityRole="button" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, minHeight: 52, borderTopWidth: 1, borderTopColor: '#F0F0F0' }}>
                <Text style={{ fontSize: 16, color: C.ink }}>{i.label}</Text><Ionicons name="chevron-forward" size={18} color="#BFBFBF" />
              </Pressable>
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}
