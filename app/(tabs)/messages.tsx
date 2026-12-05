import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { C, FONT, RADIUS } from '@/lib/theme';
import type { Conversation } from '@/lib/types';

export default function Messages() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { profile } = useAuth();
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!profile) {
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from('conversations')
      .select(
        `*,
         product:products(id, title, images, price_fcfa),
         buyer:profiles!conversations_buyer_id_fkey(id, full_name),
         seller:profiles!conversations_seller_id_fkey(id, full_name)`
      )
      .or(`buyer_id.eq.${profile.id},seller_id.eq.${profile.id}`)
      .order('created_at', { ascending: false });
    setConvs((data as Conversation[]) ?? []);
    setLoading(false);
  }, [profile]);

  useEffect(() => {
    load();
  }, [load]);

  if (!profile) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <Ionicons name="chatbubbles-outline" size={54} color={C.gray200} />
        <Text style={styles.loginTitle}>Connectez-vous</Text>
        <Text style={styles.loginTxt}>Vos conversations acheteurs-vendeurs apparaîtront ici.</Text>
        <Pressable onPress={() => router.push('/connexion')} style={styles.loginBtn}>
          <Text style={styles.loginBtnTxt}>Se connecter</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top + 10 }]}>
      <Text style={styles.title}>Messages</Text>
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={C.gold} size="large" />
        </View>
      ) : convs.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="chatbubble-ellipses-outline" size={54} color={C.gray200} />
          <Text style={styles.emptyTxt}>Aucune conversation.{'\n'}Contactez un vendeur depuis une annonce.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}>
          {convs.map((c) => {
            const other = c.buyer_id === profile.id ? c.seller : c.buyer;
            const img = c.product?.images?.[0];
            return (
              <Pressable
                key={c.id}
                style={styles.row}
                onPress={() => router.push({ pathname: '/chat/[id]', params: { id: c.id } })}
              >
                {img ? (
                  <Image source={{ uri: img }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, styles.avatarPh]}>
                    <Ionicons name="person" size={20} color={C.gray400} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={styles.name}>{other?.full_name ?? 'Utilisateur'}</Text>
                  <Text numberOfLines={1} style={styles.last}>{c.product?.title ?? c.last_message}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={C.gray400} />
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.cream },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  title: { fontFamily: FONT.display, fontSize: 24, color: C.black, paddingHorizontal: 16, marginBottom: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.white, borderRadius: RADIUS.md, padding: 12, marginBottom: 10 },
  avatar: { width: 52, height: 52, borderRadius: 14 },
  avatarPh: { backgroundColor: C.gray100, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: FONT.semi, fontSize: 15, color: C.black },
  last: { fontFamily: FONT.regular, fontSize: 12, color: C.gray500, marginTop: 3 },
  emptyTxt: { fontFamily: FONT.regular, fontSize: 14, color: C.gray500, textAlign: 'center', marginTop: 12, lineHeight: 22 },
  loginTitle: { fontFamily: FONT.display, fontSize: 22, color: C.black, marginTop: 14 },
  loginTxt: { fontFamily: FONT.regular, fontSize: 13, color: C.gray500, textAlign: 'center', marginTop: 6 },
  loginBtn: { marginTop: 18, backgroundColor: C.black, borderRadius: 14, paddingHorizontal: 30, paddingVertical: 13 },
  loginBtnTxt: { color: C.gold, fontFamily: FONT.semi, fontSize: 14 },
});
