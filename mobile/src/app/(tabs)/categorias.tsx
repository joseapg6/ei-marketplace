import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProductCard, s } from '@/components/ui';
import { useI18n } from '@/lib/i18n';
import { search, type Product } from '@/lib/products';
import { supabase } from '@/lib/supabase';
import { C } from '@/lib/theme';

export default function Categories() {
  const { t, lang } = useI18n();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [cats, setCats] = useState<{ id: number; name_pt: string; name_zh: string | null }[]>([]);
  const [results, setResults] = useState<Product[]>([]);

  useEffect(() => { supabase.from('categories').select('id,name_pt,name_zh').order('id').then(({ data }) => setCats((data ?? []) as typeof cats)); }, []);
  useEffect(() => {
    const id = setTimeout(async () => setResults(q.trim().length >= 2 ? await search(q.trim()) : []), 300);
    return () => clearTimeout(id);
  }, [q]);

  return (
    <View style={s.screen}>
      <View style={{ backgroundColor: C.yellow, paddingTop: insets.top + 8, padding: 14 }}>
        <View style={{ height: 44, borderRadius: 22, backgroundColor: C.white, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 8 }}>
          <Ionicons name="search" size={18} color="#737373" />
          <TextInput value={q} onChangeText={setQ} placeholder={t.home.search} accessibilityLabel={t.home.search} returnKeyType="search" style={{ flex: 1, fontSize: 15, color: C.ink }} />
          <Pressable onPress={() => router.push('/busca-imagem')} accessibilityRole="button" accessibilityLabel={t.imageSearch.title} hitSlop={10}><Ionicons name="camera-outline" size={22} color={C.ink} /></Pressable>
        </View>
      </View>
      {q.trim().length >= 2 ? (
        <FlatList data={results} numColumns={2} keyExtractor={(p) => p.id} columnWrapperStyle={{ gap: 10 }} contentContainerStyle={{ padding: 10, gap: 10 }} renderItem={({ item }) => <View style={{ flex: 1 }}><ProductCard p={item} /></View>} />
      ) : (
        <FlatList data={cats} keyExtractor={(c) => String(c.id)} contentContainerStyle={{ padding: 10 }} ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: C.line }} />}
          renderItem={({ item }) => <Text onPress={() => setQ((lang === 'zh' && item.name_zh) || item.name_pt)} style={{ backgroundColor: C.white, padding: 16, fontSize: 16, color: C.ink }}>{(lang === 'zh' && item.name_zh) || item.name_pt}</Text>} />
      )}
    </View>
  );
}
