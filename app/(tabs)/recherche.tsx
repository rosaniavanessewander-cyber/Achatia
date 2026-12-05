import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TextInput, View, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProductCard } from '@/components/ProductCard';
import { useAuth } from '@/lib/auth';
import { expandQuery, normalize, relevanceScore, typoMatch } from '@/lib/search';
import { supabase } from '@/lib/supabase';
import { C, FONT, RADIUS } from '@/lib/theme';
import type { Category, Product } from '@/lib/types';

export default function Recherche() {
  const params = useLocalSearchParams<{ category?: string }>();
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();
  const [q, setQ] = useState('');
  const [categoryId, setCategoryId] = useState<string | undefined>(params.category);
  const [categories, setCategories] = useState<Category[]>([]);
  const [all, setAll] = useState<Product[]>([]);
  const [favIds, setFavIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [cats, prods] = await Promise.all([
        supabase.from('categories').select('*').order('sort'),
        supabase
          .from('products')
          .select('*, seller:profiles!products_seller_id_fkey(id, full_name, phone, city, avatar_url), categories(id, name, slug)')
          .eq('status', 'active')
          .order('is_pdg_product', { ascending: false })
          .order('created_at', { ascending: false }),
      ]);
      setCategories((cats.data as Category[]) ?? []);
      setAll((prods.data as Product[]) ?? []);
      if (profile) {
        const { data: favs } = await supabase.from('favorites').select('product_id').eq('user_id', profile.id);
        setFavIds(new Set(((favs as { product_id: string }[]) ?? []).map((f) => f.product_id)));
      }
      setLoading(false);
    })();
  }, [profile]);

  const results = useMemo(() => {
    let list = all;
    if (categoryId) list = list.filter((p) => p.category_id === categoryId);
    if (!q.trim()) return list;
    const terms = expandQuery(q);
    return list
      .map((p) => {
        const t = normalize(p.title);
        const d = normalize(p.description);
        let score = 0;
        for (const term of terms) {
          if (t.includes(term)) score += 5;
          else if (terms.some((x) => typoMatch(t, x))) score += 2;          if (d.includes(term)) score += 2;
        }
        return { p, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.p);
  }, [all, q, categoryId]);

  const toggleFav = async (productId: string) => {
    if (!profile) return;
    const has = favIds.has(productId);
    setFavIds((s) => {
      const n = new Set(s);
      if (has) n.delete(productId);
      else n.add(productId);
      return n;
    });
    if (has) await supabase.from('favorites').delete().eq('user_id', profile.id).eq('product_id', productId);
    else await supabase.from('favorites').insert({ user_id: profile.id, product_id: productId });
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.searchBar}>
        <Ionicons name="search" size={20} color={C.gray400} />
        <TextInput
          placeholder="Rechercher un produit…"
          placeholderTextColor={C.gray400}
          value={q}
          onChangeText={setQ}
          style={styles.input}
          autoCapitalize="none"
        />
        {q !== '' && (
          <Pressable onPress={() => { setQ(''); setCategoryId(undefined); }}>
            <Ionicons name="close-circle" size={20} color={C.gray400} />
          </Pressable>
        )}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 4 }}>
        <CategoryChip label="Tout" active={!categoryId} onPress={() => setCategoryId(undefined)} />
        {categories.map((c) => (
          <CategoryChip key={c.id} label={c.name} active={categoryId === c.id} onPress={() => setCategoryId(c.id)} image={c.image_url} />
        ))}
      </ScrollView>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={C.gold} size="large" />
        </View>
      ) : results.length === 0 ? (
        <NotFound query={q} />
      ) : (
        <ScrollView contentContainerStyle={styles.grid} showsVerticalScrollIndicator={false}>
          {results.map((p) => (
            <ProductCard key={p.id} product={p} favorited={favIds.has(p.id)} onToggleFavorite={toggleFav} />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function CategoryChip({ label, active, onPress, image }: { label: string; active: boolean; onPress: () => void; image?: string }) {
  if (active) {
    return (
      <Pressable onPress={onPress}>
        <LinearGradient colors={[C.goldLight, C.goldDark]} style={styles.chipOn}>
          <Text style={styles.chipOnTxt}>{label}</Text>
        </LinearGradient>
      </Pressable>
    );
  }
  return (
    <Pressable onPress={onPress} style={styles.chip}>
      {image && <Image source={{ uri: image }} style={styles.chipImg} />}
      <Text style={styles.chipTxt}>{label}</Text>
    </Pressable>
  );
}

function NotFound({ query }: { query: string }) {
  return (
    <View style={styles.center}>
      <View style={styles.notFoundCard}>
        <Ionicons name="cloud-offline-outline" size={40} color={C.gray400} />
        <Text style={styles.notFoundTitle}>Aucun résultat sur ACHATIA</Text>
        <Text style={styles.notFoundTxt}>
          « {query} » n'est pas encore proposé par nos vendeurs.{'\n'}Des résultats similaires du web (From Internet) pourraient vous aider :
        </Text>
        <Pressable
          style={styles.webBtn}
          onPress={() => {
            const url = `https://www.google.com/search?q=${encodeURIComponent(query + ' Bénin acheter')}`;
            import('react-native').then(({ Linking }) => Linking.openURL(url));
          }}
        >
          <Ionicons name="globe-outline" size={16} color={C.white} />
          <Text style={styles.webBtnTxt}>Recherche Internet — « From Internet »</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.cream },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.white, marginHorizontal: 16, marginTop: 10, marginBottom: 12, borderRadius: RADIUS.md, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderColor: C.gray200 },
  input: { flex: 1, fontFamily: FONT.regular, fontSize: 15, color: C.black },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  grid: { paddingHorizontal: 16, paddingBottom: 24 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.white, borderRadius: 20, paddingVertical: 7, paddingHorizontal: 12, borderWidth: 1, borderColor: C.gray200 },
  chipOn: { borderRadius: 20, paddingVertical: 7, paddingHorizontal: 14 },
  chipOnTxt: { color: C.black, fontFamily: FONT.semi, fontSize: 12 },
  chipTxt: { fontFamily: FONT.medium, fontSize: 12, color: C.gray700 },
  chipImg: { width: 20, height: 20, borderRadius: 10 },
  notFoundCard: { backgroundColor: C.white, borderRadius: RADIUS.lg, padding: 24, alignItems: 'center', width: '100%' },
  notFoundTitle: { fontFamily: FONT.display, fontSize: 18, color: C.black, marginTop: 12, textAlign: 'center' },
  notFoundTxt: { fontFamily: FONT.regular, fontSize: 13, color: C.gray500, textAlign: 'center', marginTop: 8, lineHeight: 20 },
  webBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.black, borderRadius: RADIUS.sm, paddingHorizontal: 16, paddingVertical: 12, marginTop: 16 },
  webBtnTxt: { color: C.gold, fontFamily: FONT.semi, fontSize: 12 },
});
