import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  ImageBackground,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { FONT, C, RADIUS, SHADOW } from '@/lib/theme';
import type { Banner } from '@/lib/types';

const { width } = Dimensions.get('window');

export function AchatiaBannerCarousel({ banners }: { banners: Banner[] }) {
  const [index, setIndex] = useState(0);
  const [closed, setClosed] = useState(false);
  const scrollRef = useRef<ScrollView>(null);
  const fade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (banners.length <= 1) return;
    const t = setInterval(() => {
      setIndex((i) => {
        const next = (i + 1) % banners.length;
        scrollRef.current?.scrollTo({ x: next * (width - 32), animated: true });
        return next;
      });
    }, 10000);
    return () => clearInterval(t);
  }, [banners.length]);

  if (closed || banners.length === 0) return null;

  const close = () => {
    Animated.timing(fade, { toValue: 0, duration: 250, useNativeDriver: true }).start(() => setClosed(true));
  };

  return (
    <Animated.View style={{ opacity: fade, marginHorizontal: 16, marginTop: 12 }}>
      <View style={styles.wrap}>
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / (width - 32)))}
        >
          {banners.map((b) => (
            <ImageBackground key={b.id} source={{ uri: b.image_url }} style={styles.slide}>
              <LinearGradient colors={['rgba(10,10,10,0.15)', 'rgba(10,10,10,0.75)']} style={StyleSheet.absoluteFill} />
              <View style={styles.textContent}>
                <Text style={styles.title}>{b.title}</Text>
                <Text style={styles.subtitle}>{b.subtitle}</Text>
              </View>
            </ImageBackground>
          ))}
        </ScrollView>
        <Pressable onPress={close} hitSlop={12} style={styles.close}>
          <Ionicons name="close" size={18} color={C.white} />
        </Pressable>
        <View style={styles.dots}>
          {banners.map((_, i) => (
            <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderRadius: RADIUS.lg, overflow: 'hidden', ...SHADOW.gold },
  slide: { width: width - 32, height: 150, justifyContent: 'flex-end' },
  textContent: { padding: 20 },
  title: { color: C.white, fontSize: 22, fontFamily: FONT.display, lineHeight: 28 },
  subtitle: { color: 'rgba(255,255,255,0.9)', fontSize: 13, fontFamily: FONT.medium, marginTop: 4 },
  close: { position: 'absolute', top: 10, right: 10, backgroundColor: 'rgba(0,0,0,0.45)', borderRadius: 14, padding: 3 },
  dots: { position: 'absolute', bottom: 8, right: 14, flexDirection: 'row', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.5)' },
  dotActive: { backgroundColor: C.gold, width: 16 },
});
