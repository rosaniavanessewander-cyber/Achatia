import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { C, FONT, RADIUS, SHADOW } from '@/lib/theme';
import { formatFcfa } from '@/lib/utils';
import type { Product } from '@/lib/types';

interface Props {
  product: Product;
  favorited: boolean;
  onToggleFavorite: (id: string) => void;
  width?: number;
}

export function ProductCard({ product, favorited, onToggleFavorite, width: w }: Props) {
  const router = useRouter();
  const scale = useRef(new Animated.Value(1)).current;
  const heart = useRef(new Animated.Value(favorited ? 1 : 0)).current;
  const [fav, setFav] = useState(favorited);
  const img = product.images?.[0];
  const boosted = product.boost_until && new Date(product.boost_until) > new Date();

  useEffect(() => setFav(favorited), [favorited]);

  if (!img) return null;

  const press = () => {
    Animated.sequence([
      Animated.spring(scale, { toValue: 0.97, useNativeDriver: true, speed: 40 }),
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 40 }),
    ]).start();
    router.push({ pathname: '/produit/[id]', params: { id: product.id } });
  };

  const toggleFav = (e: import('react-native').GestureResponderEvent) => {
    e.stopPropagation();
    const next = !fav;
    setFav(next);
    Animated.spring(heart, { toValue: next ? 1 : 0, speed: 30, useNativeDriver: true }).start();
    onToggleFavorite(product.id);
  };

  return (
    <Animated.View style={[styles.card, { width: w ?? '100%' }, { transform: [{ scale }] }]}>
      <Pressable onPress={press} style={styles.press}>
        <View style={styles.imgWrap}>
          <Image source={{ uri: img }} style={styles.img} resizeMode="cover" />
          <LinearGradient colors={['transparent', 'rgba(0,0,0,0.45)']} style={styles.grad} />
          <View style={styles.badges}>
            {product.is_pdg_product && (
              <View style={[styles.badge, { backgroundColor: C.goldDark }]}>
                <Ionicons name="star" size={9} color={C.white} />
                <Text style={styles.badgeTxt}>VEDETTE</Text>
              </View>
            )}
            {boosted && (
              <View style={[styles.badge, { backgroundColor: C.orange }]}>
                <Ionicons name="flash" size={9} color={C.white} />
                <Text style={styles.badgeTxt}>BOOSTÉ</Text>
              </View>
            )}
          </View>
          <Pressable onPress={toggleFav} style={styles.heartBtn}>
            <Animated.View style={{ transform: [{ scale: heart.interpolate({ inputRange: [0, 1], outputRange: [1, 1.25] }) }] }}>
              <Ionicons name={fav ? 'heart' : 'heart-outline'} size={20} color={fav ? C.orange : C.white} />
            </Animated.View>
          </Pressable>
          {product.status === 'sold' && (
            <View style={styles.sold}>
              <Text style={styles.soldTxt}>VENDU</Text>
            </View>
          )}
        </View>
        <View style={styles.info}>
          <Text numberOfLines={2} style={styles.title}>{product.title}</Text>
          <Text style={styles.price}>{formatFcfa(product.price_fcfa)}</Text>
          <View style={styles.metaRow}>
            <Ionicons name="location-outline" size={11} color={C.gray500} />
            <Text style={styles.meta}>{product.location}</Text>
            <View style={styles.cond}>
              <Text style={styles.condTxt}>{product.condition.toUpperCase()}</Text>
            </View>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: C.white, borderRadius: RADIUS.md, overflow: 'hidden', ...SHADOW.card, marginBottom: 12 },
  press: {},
  imgWrap: { width: '100%', aspectRatio: 0.92, backgroundColor: C.gray100 },
  img: { width: '100%', height: '100%' },
  grad: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 70 },
  badges: { position: 'absolute', top: 10, left: 10, flexDirection: 'row', gap: 6 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgeTxt: { color: C.white, fontSize: 9, fontFamily: FONT.bold, letterSpacing: 0.5 },
  heartBtn: { position: 'absolute', bottom: 8, right: 8, backgroundColor: 'rgba(0,0,0,0.35)', borderRadius: 16, padding: 6 },
  sold: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(255,255,255,0.6)', alignItems: 'center', justifyContent: 'center' },
  soldTxt: { fontFamily: FONT.bold, fontSize: 22, color: C.black, letterSpacing: 4 },
  info: { padding: 12 },
  title: { fontSize: 14, fontFamily: FONT.semi, color: C.black, lineHeight: 19, minHeight: 38 },
  price: { fontSize: 17, fontFamily: FONT.bold, color: C.orangeDark, marginTop: 4 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  meta: { fontSize: 11, fontFamily: FONT.regular, color: C.gray500, flex: 1 },
  cond: { backgroundColor: C.gray100, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  condTxt: { fontSize: 8, fontFamily: FONT.bold, color: C.gray700, letterSpacing: 0.5 },
});
