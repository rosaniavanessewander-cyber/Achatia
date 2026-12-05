import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BannerCarousel } from '@/components/BannerCarousel';
import { ProductCard } from '@/components/ProductCard';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { C, FONT, RADIUS, SHADOW } from '@/lib/theme';
import type { Banner, Category, Product } from '@/lib/types';

const { width } = Dimensions.get('window');
const NUM_COLS = 2;
const PAGE = 8;

export default function Accueil() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { profile } = useAuth();
  const [banners, setBanners] = useState<Banner[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [favIds, setFavIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(0);
  const [end, setEnd] = useState(false);
  const scrollY = useRef(new Animated.Value(0)).current;
  const headerOpacity = scrollY.interpolate({ inputRange: [0, 120], outputRange: [1, 0], extrapolate: 'clamp' });

  const load = useCallback(async (pageNum: number, replace: boolean) => {
    const from = pageNum * PAGE;
    const { data } = await supabase
      .from('products')
      .select('*, seller:profiles!products_seller_id_fkey(id, full_name, phone, city, avatar_url), categories(id, name, slug)')
      .eq('status', 'active')
      .order('is_pdg_product', { ascending: false })
      .order('boost_until', { ascending: false, nullsFirst: false })
      .order('created_at', { ascending: false })
      .range(from, from + PAGE - 1);
    const rows = (data as Product[]) ?? [];
    setProducts((prev) => (replace ? rows : [...prev, ...rows.filter((r) => !prev.some((p) => p.id === r.id))]));
    setEnd(rows.length < PAGE);
    setPage(pageNum);
  }, []);

  useEffect(() => {
    (async () => {
      const [b, c] = await Promise.all([
        supabase.from('banners').select('*').eq('active', true).order('sort'),
        supabase.from('categories').select('*').order('sort'),
      ]);
      setBanners((b.data as Banner[]) ?? []);
      setCategories((c.data as Category[]) ?? []);
      await load(0, true);
      setLoading(false);
    })();
  }, [load]);

  useEffect(() => {
    (async () => {
      if (!profile) return;
      const { data } = await supabase.from('favorites').select('product_id').eq('user_id', profile.id);
      setFavIds(new Set(((data as { product_id: string }[]) ?? []).map((f) => f.product_id)));
    })();
  }, [profile]);

  const toggleFav = async (productId: string) => {
    if (!profile) {
      router.push('/connexion');
      return;
    }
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

  const onRefresh = async () => {
    setRefreshing(true);
    await load(0, true);
    setRefreshing(false);
  };

  const pdgProducts = useMemo(() => products.filter((p) => p.is_pdg_product), [products]);
  const boosted = useMemo(
    () => products.filter((p) => !p.is_pdg_product && p.boost_until && new Date(p.boost_until) > new Date()),
    [products]
  );
  const others = useMemo(() => products.filter((p) => !p.is_pdg_product), [products]);

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: C.black, paddingTop: insets.top }]}>
        <ActivityIndicator color={C.gold} size="large" />
        <Text style={styles.loadingTxt}>ACHATIA</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <Animated.View style={[styles.header, { paddingTop: insets.top + 6, opacity: headerOpacity }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.brand}>ACHATIA</Text>
          <Text style={styles.slogan}>Acheter – Vendre – Aider à vendre – Gagner</Text>
        </View>
        <Pressable onPress={() => router.push('/connexion')} style={styles.notifBtn}>
          <Ionicons name="notifications-outline" size={22} color={C.gold} />
        </Pressable>
      </Animated.View>

      <Animated.ScrollView
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
        scrollEventThrottle={16}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.gold} />}
        contentContainerStyle={{ paddingBottom: 24 }}
      >
        <BannerCarousel banners={banners} />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 18 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
          {categories.map((cat) => (
            <Pressable
              key={cat.id}
              onPress={() => router.push({ pathname: '/(tabs)/recherche', params: { category: cat.id } })}
              style={styles.catCard}
            >
              <Image source={{ uri: cat.image_url }} style={styles.catImg} />
              <LinearGradient colors={['transparent', 'rgba(0,0,0,0.8)']} style={styles.catGrad} />
              <Text numberOfLines={2} style={styles.catName}>{cat.name}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {pdgProducts.length > 0 && (
          <View style={{ marginTop: 24 }}>
            <View style={styles.sectionHead}>
              <Ionicons name="star" size={18} color={C.gold} />
              <Text style={styles.sectionTitle}>Vedette — Direction ACHATIA</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
              {pdgProducts.map((p) => (
                <ProductCard key={p.id} product={p} favorited={favIds.has(p.id)} onToggleFavorite={toggleFav} width={230} />
              ))}
            </ScrollView>
          </View>
        )}

        {boosted.length > 0 && (
          <View style={{ marginTop: 24 }}>
            <View style={styles.sectionHead}>
              <Ionicons name="flash" size={18} color={C.orange} />
              <Text style={styles.sectionTitle}>Produits Boostés</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
              {boosted.map((p) => (
                <ProductCard key={p.id} product={p} favorited={favIds.has(p.id)} onToggleFavorite={toggleFav} width={230} />
              ))}
            </ScrollView>
          </View>
        )}

        <View style={styles.sectionHead}>
          <Ionicons name="grid-outline" size={18} color={C.gold} />
          <Text style={styles.sectionTitle}>Nouveautés</Text>
        </View>
        <View style={styles.masonry}>
          {others.map((p) => (
            <ProductCard key={p.id} product={p} favorited={favIds.has(p.id)} onToggleFavorite={toggleFav} />
          ))}
        </View>

        {!end && (
          <Pressable style={styles.more} onPress={() => load(page + 1, false)}>
            <Text style={styles.moreTxt}>Voir plus</Text>
          </Pressable>
        )}
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.cream },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingTxt: { color: C.gold, fontFamily: FONT.display, fontSize: 28, letterSpacing: 6, marginTop: 14 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 12 },
  brand: { color: C.goldDark, fontFamily: FONT.display, fontSize: 26, letterSpacing: 3 },
  slogan: { color: C.gray500, fontFamily: FONT.light, fontSize: 10, marginTop: 2, letterSpacing: 0.4 },
  notifBtn: { padding: 8 },
  catCard: { width: 120, height: 150, borderRadius: RADIUS.md, overflow: 'hidden' },
  catImg: { ...StyleSheet.absoluteFillObject },
  catGrad: { ...StyleSheet.absoluteFillObject },
  catName: { position: 'absolute', bottom: 10, left: 10, right: 10, color: C.white, fontFamily: FONT.semi, fontSize: 13, lineHeight: 17 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, marginTop: 24, marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontFamily: FONT.display, color: C.black },
  masonry: { paddingHorizontal: 16, flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  more: { alignSelf: 'center', marginTop: 8, marginBottom: 20, borderRadius: RADIUS.md, paddingHorizontal: 28, paddingVertical: 12, backgroundColor: C.black },
  moreTxt: { color: C.gold, fontFamily: FONT.semi, fontSize: 13 },
});
