import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProductCard } from '@/components/ProductCard';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { C, FONT } from '@/lib/theme';
import type { Product } from '@/lib/types';

export default function Favoris() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { profile } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    if (!profile) {
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from('favorites')
      .select('product:products!favorites_product_id_fkey(*, seller:profiles!products_seller_id_fkey(id, full_name, phone, city, avatar_url), categories(id, name, slug))')
      .eq('user_id', profile.id);
    const rows = ((data as { product: Product | null }[]) ?? []).map((r) => r.product).filter(Boolean) as Product[];
    setProducts(rows);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, [profile]);

  const toggleFav = async (productId: string) => {
    if (!profile) return;
    await supabase.from('favorites').delete().eq('user_id', profile.id).eq('product_id', productId);
    setProducts((prev) => prev.filter((p) => p.id !== productId));
  };

  if (!profile) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <Ionicons name="heart-outline" size={54} color={C.gray200} />
        <Text style={styles.loginTitle}>Connectez-vous</Text>
        <Text style={styles.loginTxt}>Retrouvez vos coups de cœur sur tous vos appareils.</Text>
        <PressableSubmit onPress={() => router.push('/connexion')} />
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top + 10 }]}>
      <Text style={styles.title}>Mes Favoris</Text>
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={C.gold} size="large" />
        </View>
      ) : products.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="heart-dislike-outline" size={54} color={C.gray200} />
          <Text style={styles.emptyTxt}>Aucun favori pour le moment{'\n'}Touchez le cœur sur un produit</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.grid} showsVerticalScrollIndicator={false}>
          {products.map((p) => (
            <ProductCard key={p.id} product={p} favorited onToggleFavorite={toggleFav} />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function PressableSubmit({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.loginBtn}>
      <Text style={styles.loginBtnTxt}>Se connecter</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.cream },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  title: { fontFamily: FONT.display, fontSize: 24, color: C.black, paddingHorizontal: 16, marginBottom: 14 },
  grid: { paddingHorizontal: 16, paddingBottom: 24 },
  emptyTxt: { fontFamily: FONT.regular, fontSize: 14, color: C.gray500, textAlign: 'center', marginTop: 12, lineHeight: 22 },
  loginTitle: { fontFamily: FONT.display, fontSize: 22, color: C.black, marginTop: 14 },
  loginTxt: { fontFamily: FONT.regular, fontSize: 13, color: C.gray500, textAlign: 'center', marginTop: 6 },
  loginBtn: { marginTop: 18, backgroundColor: C.black, borderRadius: 14, paddingHorizontal: 30, paddingVertical: 13 },
  loginBtnTxt: { color: C.gold, fontFamily: FONT.semi, fontSize: 14 },
});
