import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { useI18n } from '@/lib/i18n';
import { C } from '@/lib/theme';

type IconName = keyof typeof Ionicons.glyphMap;

export default function TabLayout() {
  const { t } = useI18n();
  const tab = (name: string, label: string, icon: IconName, iconOn: IconName) => (
    <Tabs.Screen
      name={name}
      options={{ title: label, tabBarIcon: ({ color, focused }) => <Ionicons name={focused ? iconOn : icon} size={24} color={typeof color === "string" ? color : C.ink} /> }}
    />
  );
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: C.blue, tabBarInactiveTintColor: C.ink, tabBarLabelStyle: { fontSize: 12 } }}>
      {tab('index', t.tabs.home, 'home-outline', 'home')}
      {tab('categorias', t.tabs.cats, 'grid-outline', 'grid')}
      {tab('carrinho', t.tabs.cart, 'cart-outline', 'cart')}
      {tab('compras', t.tabs.orders, 'bag-outline', 'bag')}
      {tab('mais', t.tabs.more, 'menu-outline', 'menu')}
    </Tabs>
  );
}
