import Ionicons from '@expo/vector-icons/Ionicons';
import { Link, router } from 'expo-router';
import type { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useI18n } from '@/lib/i18n';
import { firstImage, title, type Product } from '@/lib/products';
import { C, kz } from '@/lib/theme';

export function LangSwitch() {
  const { lang, setLang } = useI18n();
  return (
    <View style={s.lang} accessibilityRole="radiogroup">
      {(['pt', 'zh'] as const).map((l) => (
        <Pressable key={l} onPress={() => setLang(l)} accessibilityRole="radio" accessibilityState={{ selected: lang === l }} style={[s.langBtn, lang === l && { backgroundColor: C.ink }]}>
          <Text style={[s.langTxt, lang === l && { color: C.white }]}>{l === 'pt' ? 'PT' : '中文'}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Logo() {
  return <View style={s.logo}><Text style={s.logoTxt}>Ei</Text></View>;
}

/** Inner pages: back · centred logo · language (pages without search centre the logo). */
export function BackHeader() {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.backHdr, { paddingTop: insets.top + 6 }]}>
      <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button" accessibilityLabel="Voltar" style={s.icon44}>
        <Ionicons name="chevron-back" size={26} color={C.ink} />
      </Pressable>
      <Link href="/" accessibilityLabel="Ei"><Logo /></Link>
      <View style={{ flex: 1, alignItems: 'flex-end' }}><LangSwitch /></View>
    </View>
  );
}

export function Button({ title: label, onPress, variant = 'primary', disabled }: { title: string; onPress: () => void; variant?: 'primary' | 'soft'; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" style={({ pressed }) => [s.btn, variant === 'soft' ? { backgroundColor: C.blueSoft } : { backgroundColor: C.blue }, (pressed || disabled) && { opacity: 0.7 }]}>
      <Text style={[s.btnTxt, { color: variant === 'soft' ? C.blue : C.white }]}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, ...props }: { label: string } & TextInputProps) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor="#999" style={s.input} {...props} />
    </View>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={s.card}>{children}</View>;
}

export function ProductCard({ p, badge, onAdd }: { p: Product; badge?: string; onAdd?: () => void }) {
  const { lang, t } = useI18n();
  const img = firstImage(p);
  const price = Number(p.price_kz);
  const old = p.old_price_kz ? Number(p.old_price_kz) : null;
  const off = old && old > price ? Math.round((1 - price / old) * 100) : null;
  return (
    <View style={s.pcard}>
      <Link href={{ pathname: '/produto/[id]', params: { id: p.id } }} asChild>
        <Pressable accessibilityRole="link">
          <View>
            {img ? <Image source={{ uri: img }} style={s.pimg} accessibilityIgnoresInvertColors /> : <View style={[s.pimg, { backgroundColor: '#F5F5F5' }]} />}
            {badge ? <Text style={s.badge}>{badge}</Text> : null}
          </View>
          <View style={{ padding: 10, gap: 4 }}>
            <Text numberOfLines={2} style={{ fontSize: 14, color: C.ink }}>{title(p, lang)}</Text>
            {off ? <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><Text style={s.off}>{off}% OFF</Text><Text style={s.old}>{kz(old)}</Text></View> : null}
            <Text style={{ fontSize: 21, color: C.ink }}>{kz(price)}</Text>
            <Text style={{ fontSize: 12, color: '#4D4D4D' }}>{p.bulky ? `${t.ship.car} · ${kz(30000)}` : `${t.ship.moto} · ${kz(7000)}`}</Text>
          </View>
        </Pressable>
      </Link>
      {onAdd ? (
        <Pressable onPress={onAdd} accessibilityRole="button" accessibilityLabel={t.home.addCart} style={s.addBtn}>
          <Ionicons name="cart-outline" size={20} color={C.blue} />
        </Pressable>
      ) : null}
    </View>
  );
}

export const s = StyleSheet.create({
  lang: { flexDirection: 'row', borderWidth: 1, borderColor: C.ink, borderRadius: 6, overflow: 'hidden' },
  langBtn: { minHeight: 32, minWidth: 40, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: C.white },
  langTxt: { fontSize: 12, fontWeight: '600', color: C.ink },
  logo: { backgroundColor: C.navy, borderRadius: 10, paddingHorizontal: 10 },
  logoTxt: { color: C.yellow, fontSize: 22, fontWeight: '700', lineHeight: 34 },
  backHdr: { backgroundColor: C.yellow, paddingHorizontal: 8, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  icon44: { minWidth: 44, minHeight: 44, alignItems: 'flex-start', justifyContent: 'center', flex: 1 },
  btn: { minHeight: 50, borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  btnTxt: { fontSize: 16, fontWeight: '600' },
  label: { fontSize: 13, color: '#4D4D4D' },
  input: { borderWidth: 1, borderColor: '#BFBFBF', borderRadius: 6, paddingHorizontal: 12, paddingVertical: 12, fontSize: 15, color: C.ink, backgroundColor: C.white },
  card: { backgroundColor: C.white, borderRadius: 8, padding: 16, gap: 12 },
  pcard: { backgroundColor: C.white, borderRadius: 10, overflow: 'hidden' },
  pimg: { width: '100%', aspectRatio: 1 },
  badge: { position: 'absolute', left: 8, bottom: 8, backgroundColor: '#FF7733', color: C.white, fontSize: 11, fontWeight: '700', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 3, overflow: 'hidden' },
  off: { backgroundColor: C.green, color: C.white, fontSize: 12, fontWeight: '700', paddingHorizontal: 5, borderRadius: 3, overflow: 'hidden' },
  old: { fontSize: 12, color: '#737373', textDecorationLine: 'line-through' },
  addBtn: { position: 'absolute', right: 8, top: 8, width: 44, height: 44, borderRadius: 22, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', elevation: 3, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  screen: { flex: 1, backgroundColor: C.bg },
  h1: { fontSize: 20, fontWeight: '600', color: C.ink },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
