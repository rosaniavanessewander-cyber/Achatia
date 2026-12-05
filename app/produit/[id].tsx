import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProductCard } from '@/components/ProductCard';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { C, FONT, RADIUS, SHADOW } from '@/lib/theme';
import { formatFcfa } from '@/lib/utils';
import type { Product } from '@/lib/types';

const { width } = Dimensions.get('window');

export default function ProduitDetail() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useRouter().useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const [product, setProduct] = useState<Product | null>(null);
  const [similar, setSimilar] = useState<Product[]>([]);
  const [favIds, setFavIds] = useState<Set<string>>(new Set());
  const [imgIndex, setImgIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [chatting, setChatting] = useState(false);
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('products')
        .select('*, seller:profiles!products_seller_id_fkey(id, full_name, phone, city, avatar_url), categories(id, name, slug)')
        .eq('id', id)
        .maybeSingle();
      setProduct((data as Product) ?? null);
      if (data) {
        Animated.timing(fade, { toValue: 1, duration: 350, useNativeDriver: true }).start();
        const { data: sims } = await supabase
          .from('products')
          .select('*, seller:profiles!products_seller_id_fkey(id, full_name, phone, city, avatar_url), categories(id, name, slug)')
          .eq('status', 'active')
          .neq('id', id)
          .eq('category_id', (data as Product).category_id ?? '')
          .limit(6);
        let simRows = (sims as Product[]) ?? [];
        if (simRows.length < 3) {
          const { data: more } = await supabase
            .from('products')
            .select('*, seller:profiles!products_seller_id_fkey(id, full_name, phone, city, avatar_url), categories(id, name, slug)')
            .eq('status', 'active')
            .neq('id', id)
            .limit(6);
          simRows = (more as Product[]) ?? [];
        }
        setSimilar(simRows);
        if (profile) {
          const { data: favs } = await supabase.from('favorites').select('product_id').eq('user_id', profile.id);
          setFavIds(new Set(((favs as { product_id: string }[]) ?? []).map((f) => f.product_id)));
        }
      }
      setLoading(false);
    })();
  }, [id, profile]);

  const isFav = product ? favIds.has(product.id) : false;

  const toggleFav = async () => {
    if (!profile || !product) {
      router.push('/connexion');
      return;
    }
    const has = favIds.has(product.id);
    setFavIds((s) => {
      const n = new Set(s);
      if (has) n.delete(product.id);
      else n.add(product.id);
      return n;
    });
    if (has) await supabase.from('favorites').delete().eq('user_id', profile.id).eq('product_id', product.id);
    else await supabase.from('favorites').insert({ user_id: profile.id, product_id: product.id });
  };

  const contactSeller = async () => {
    if (!profile || !product) {
      router.push('/connexion');
      return;
    }
    setChatting(true);
    const { data: existing } = await supabase
      .from('conversations')
      .select('id')
      .eq('buyer_id', profile.id)
      .eq('seller_id', product.seller_id)
      .eq('product_id', product.id)
      .maybeSingle();
    let convId = existing?.id;
    if (!convId) {
      const { data: conv } = await supabase
        .from('conversations')
        .insert({ product_id: product.id, buyer_id: profile.id, seller_id: product.seller_id, last_message: 'Bonjour, je suis intéressé(e)…' })
        .select('id')
        .single();
      convId = conv?.id;
    }
    setChatting(false);
    if (convId) router.push({ pathname: '/chat/[id]', params: { id: convId } });
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: C.black }]}>
        <ActivityIndicator color={C.gold} size="large" />
      </View>
    );
  }

  if (!product) {
    return (
      <View style={[styles.center, { backgroundColor: C.black }]}>
        <Text style={{ color: C.white, fontFamily: FONT.semi }}>Produit introuvable</Text>
        <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: C.gold, fontFamily: FONT.semi }}>Retour</Text>
        </Pressable>
      </View>
    );
  }

  const imgs = product.images?.length ? product.images : [''];

  return (
    <Animated.View style={[styles.root, { opacity: fade, paddingBottom: insets.bottom }]}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View>
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScroll={(e) => setImgIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
            scrollEventThrottle={100}
          >
            {imgs.map((uri, i) => (
              <Image key={i} source={{ uri }} style={styles.heroImg} />
            ))}
          </ScrollView>
          <Pressable onPress={() => router.back()} style={[styles.closeBtn, { top: insets.top + 8 }]}>
            <Ionicons name="close" size={24} color={C.black} />
          </Pressable>
          <View style={styles.dots}>
            {imgs.map((_, i) => (
              <View key={i} style={[styles.dot, i === imgIndex && styles.dotOn]} />
            ))}
          </View>
        </View>

        <View style={styles.body}>
          {product.is_pdg_product && (
            <View style={styles.vedette}>
              <Ionicons name="star" size={12} color={C.goldDark} />
              <Text style={styles.vedetteTxt}>VEDETTE — PIÈCE DE LA DIRECTION</Text>
            </View>
          )}
          {product.boost_until && new Date(product.boost_until) > new Date() && (
            <View style={[styles.vedette, { backgroundColor: C.orangeSoft }]}>
              <Ionicons name="flash" size={12} color={C.orangeDark} />
              <Text style={[styles.vedetteTxt, { color: C.orangeDark }]}>PRODUIT BOOSTÉ</Text>
            </View>
          )}
          <Text style={styles.title}>{product.title}</Text>
          <Text style={styles.price}>{formatFcfa(product.price_fcfa)}</Text>
          {product.price_fcfa >= 6 && (
            <Text style={styles.bulk}>Prix en gros : dès 6 pièces, −10% automatiquement</Text>
          )}

          <View style={styles.metaRow}>
            <View style={styles.metaChip}>
              <Ionicons name="location" size={13} color={C.gray700} />
              <Text style={styles.metaTxt}>{product.location}</Text>
            </View>
            <View style={styles.metaChip}>
              <Text style={styles.metaTxt}>{product.condition === 'neuf' ? 'NEUF' : 'OCCASION'}</Text>
            </View>
            {product.categories && (
              <View style={styles.metaChip}>
                <Text style={styles.metaTxt}>{product.categories.name}</Text>
              </View>
            )}
          </View>

          <Text style={styles.descTitle}>Description</Text>
          <Text style={styles.desc}>{product.description}</Text>

          <View style={styles.sellerCard}>
            <View style={styles.sellerAvatar}>
              <Text style={styles.sellerAvatarTxt}>{product.seller?.full_name?.charAt(0)?.toUpperCase() ?? 'V'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.sellerName}>{product.seller?.full_name ?? 'Vendeur'}</Text>
              <Text style={styles.sellerCity}>{product.seller?.city}</Text>
            </View>
            <Ionicons name="verified" size={20} color={C.gold} />
          </View>

          {similar.length > 0 && (
            <>
              <Text style={styles.simTitle}>Tu vas aussi aimer</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 16 }}>
                {similar.map((p) => (
                  <ProductCard key={p.id} product={p} favorited={favIds.has(p.id)} onToggleFavorite={(pid) => toggleFavById(pid, setFavIds, profile?.id)} width={200} />
                ))}
              </ScrollView>
            </>
          )}
        </View>
      </ScrollView>

      <View style={styles.bottomBar}>
        <Pressable onPress={toggleFav} style={styles.favBtn}>
          <Ionicons name={isFav ? 'heart' : 'heart-outline'} size={24} color={isFav ? C.orange : C.black} />
        </Pressable>
        <Pressable style={[styles.contactBtn, chatting && { opacity: 0.7 }]} onPress={contactSeller}>
          <Ionicons name="chatbubble-ellipses" size={20} color={C.black} />
          <Text style={styles.contactTxt}>Contacter le vendeur</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}

async function toggleFavById(
  pid: string,
  setFavIds: React.Dispatch<React.SetStateAction<Set<string>>>,
  uid?: string
) {
  if (!uid) return;
  setFavIds((s) => {
    const n = new Set(s);
    if (n.has(pid)) n.delete(pid);
    else n.add(pid);
    return n;
  });
  const has = (await supabase.from('favorites').select('product_id').eq('user_id', uid).eq('product_id', pid).maybeSingle()).data;
  if (has) await supabase.from('favorites').delete().eq('user_id', uid).eq('product_id', pid);
  else await supabase.from('favorites').insert({ user_id: uid, product_id: pid });
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.cream },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  heroImg: { width, height: width * 1.05, backgroundColor: C.gray100 },
  closeBtn: { position: 'absolute', left: 16, backgroundColor: 'rgba(255,255,255,0.92)', borderRadius: 20, width: 40, height: 40, alignItems: 'center', justifyContent: 'center', ...SHADOW.card },
  dots: { flexDirection: 'row', gap: 5, position: 'absolute', bottom: 12, alignSelf: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.6)' },
  dotOn: { backgroundColor: C.gold, width: 18 },
  body: { padding: 18 },
  vedette: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 5, backgroundColor: 'rgba(212,175,55,0.15)', borderRadius: 8, paddingHorizontal: 9, paddingVertical: 5, marginBottom: 10 },
  vedetteTxt: { color: C.goldDark, fontFamily: FONT.bold, fontSize: 10, letterSpacing: 1 },
  title: { fontFamily: FONT.display, fontSize: 24, color: C.black, lineHeight: 30 },
  price: { fontFamily: FONT.bold, fontSize: 26, color: C.orangeDark, marginTop: 8 },
  bulk: { fontFamily: FONT.medium, fontSize: 12, color: C.success, marginTop: 6 },
  metaRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 12 },
  metaChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.white, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: C.gray200 },
  metaTxt: { fontFamily: FONT.medium, fontSize: 11, color: C.gray700 },
  descTitle: { fontFamily: FONT.semi, fontSize: 15, color: C.black, marginTop: 20, marginBottom: 6 },
  desc: { fontFamily: FONT.regular, fontSize: 14, color: C.gray700, lineHeight: 22 },
  sellerCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.white, borderRadius: RADIUS.md, padding: 14, marginTop: 20, ...SHADOW.card },
  sellerAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.black, alignItems: 'center', justifyContent: 'center' },
  sellerAvatarTxt: { color: C.gold, fontFamily: FONT.bold, fontSize: 18 },
  sellerName: { fontFamily: FONT.semi, fontSize: 15, color: C.black },
  sellerCity: { fontFamily: FONT.regular, fontSize: 12, color: C.gray500, marginTop: 2 },
  simTitle: { fontFamily: FONT.display, fontSize: 19, color: C.black, marginTop: 26, marginBottom: 12 },
  bottomBar: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingTop: 12, backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.gray100 },
  favBtn: { width: 54, borderRadius: RADIUS.md, borderWidth: 1.5, borderColor: C.gray200, alignItems: 'center', justifyContent: 'center' },
  contactBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C.gold, borderRadius: RADIUS.md, paddingVertical: 16 },
  contactTxt: { fontFamily: FONT.bold, fontSize: 15, color: C.black },
});
