import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LuxButton } from '@/components/LuxButton';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { C, FONT, RADIUS, SHADOW } from '@/lib/theme';
import { formatFcfa } from '@/lib/utils';
import type { GuideurCollaboration, Product } from '@/lib/types';

export default function GuideurDashboard() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();
  const [toDiscover, setToDiscover] = useState<Product[]>([]);
  const [myCollabs, setMyCollabs] = useState<GuideurCollaboration[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!profile) return;
    const [p, c] = await Promise.all([
      supabase
        .from('products')
        .select('*, seller:profiles!products_seller_id_fkey(id, full_name, city), categories(name)')
        .eq('status', 'active')
        .gt('commission_fcfa', 0)
        .order('created_at', { ascending: false })
        .limit(20),
      supabase
        .from('guideur_collaborations')
        .select('*, product:products(id, title, images, price_fcfa), seller:profiles!guideur_collaborations_seller_id_fkey(id, full_name)')
        .eq('guideur_id', profile.id)
        .order('created_at', { ascending: false }),
    ]);
    setToDiscover((p.data as Product[]) ?? []);
    setMyCollabs((c.data as GuideurCollaboration[]) ?? []);
    setLoading(false);
  }, [profile]);

  useEffect(() => {
    load();
  }, [load]);

  if (!profile || profile.guideur_status !== 'approuve') {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <Text style={styles.emptyTxt}>Espace réservé aux Guideurs officiels.</Text>
        <LuxButton title="Devenir Guideur" onPress={() => router.push('/guideur')} style={{ alignSelf: 'center', marginTop: 16, paddingHorizontal: 30 }} />
      </View>
    );
  }

  const propose = async (p: Product) => {
    await supabase.from('guideur_collaborations').insert({
      guideur_id: profile.id,
      product_id: p.id,
      seller_id: p.seller_id,
      commission_fcfa: p.commission_fcfa,
      status: 'proposed',
    });
    load();
  };

  const share = async (p: Product) => {
    const url = `https://achatia.bj/produit/${p.id}`;
    const { Share } = await import('react-native');
    Share.share({ message: `Découvrez « ${p.title} » sur ACHATIA : ${formatFcfa(p.price_fcfa)} — ${url}` });
  };

  const active = myCollabs.filter((c) => c.status === 'accepted' || c.status === 'proposed');
  const paid = myCollabs.filter((c) => c.status === 'paid');

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back}>
          <Ionicons name="chevron-back" size={26} color={C.gold} />
        </Pressable>
        <Text style={styles.title}>Tableau Guideur</Text>
        <View style={{ width: 42 }} />
      </View>

      <LinearGradient colors={['#1A1208', C.black]} style={styles.wallet}>
        <Text style={styles.walletLbl}>Commissions gagnées</Text>
        <Text style={styles.walletVal}>{formatFcfa(profile.balance_fcfa)}</Text>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
          <View style={styles.miniStat}>
            <Text style={styles.miniVal}>{active.length}</Text>
            <Text style={styles.miniLbl}>En cours</Text>
          </View>
          <View style={styles.miniStat}>
            <Text style={styles.miniVal}>{paid.length}</Text>
            <Text style={styles.miniLbl}>Payées</Text>
          </View>
          <View style={styles.miniStat}>
            <Text style={styles.miniVal}>{profile.exam_score ?? '—'}%</Text>
            <Text style={styles.miniLbl}>Examen</Text>
          </View>
        </View>
        <LuxButton title="RETIRER mes commissions" onPress={() => router.push('/portefeuille')} style={{ marginTop: 14, alignSelf: 'stretch' }} variant="orange" />
      </LinearGradient>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={C.gold} size="large" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
          <Text style={styles.sectionTitle}>À découvrir — produits avec commission</Text>
          {toDiscover.length === 0 && <Text style={styles.emptyTxt}>Aucun produit avec commission pour l’instant.</Text>}
          {toDiscover.map((p) => {
            const already = myCollabs.some((c) => c.product_id === p.id && c.status !== 'refused');
            return (
              <View key={p.id} style={styles.card}>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  {p.images?.[0] ? <Image source={{ uri: p.images[0] }} style={styles.cardImg} /> : <View style={[styles.cardImg, { backgroundColor: C.gray100 }]} />}
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={2} style={styles.cardTitle}>{p.title}</Text>
                    <Text style={styles.cardPrice}>{formatFcfa(p.price_fcfa)}</Text>
                    <Text style={styles.cardMeta}>Vendeur : {p.seller?.full_name ?? '—'} · {p.seller?.city}</Text>
                    <Text style={styles.cardComm}>Commission : {formatFcfa(p.commission_fcfa)}</Text>
                  </View>
                </View>
                <View style={styles.actions}>
                  <Pressable onPress={() => propose(p)} disabled={already} style={[styles.cta, already && { opacity: 0.5 }]}>
                    <Ionicons name="hand-left" size={14} color={C.black} />
                    <Text style={styles.ctaTxt}>{already ? 'Demande envoyée' : 'Promouvoir'}</Text>
                  </Pressable>
                  <Pressable onPress={() => share(p)} style={[styles.cta, { backgroundColor: C.black }]}>
                    <Ionicons name="share-social" size={14} color={C.gold} />
                    <Text style={[styles.ctaTxt, { color: C.gold }]}>Partager</Text>
                  </Pressable>
                </View>
              </View>
            );
          })}

          <Text style={styles.sectionTitle}>Mes collaborations</Text>
          {myCollabs.length === 0 && <Text style={styles.emptyTxt}>Aucune collaboration en cours.</Text>}
          {myCollabs.map((c) => (
            <View key={c.id} style={styles.card}>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                {c.product?.images?.[0] ? <Image source={{ uri: c.product.images[0] }} style={styles.cardImg} /> : <View style={[styles.cardImg, { backgroundColor: C.gray100 }]} />}
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={2} style={styles.cardTitle}>{c.product?.title}</Text>
                  <Text style={styles.cardMeta}>Vendeur : {c.seller?.full_name ?? '—'}</Text>
                  <Text style={styles.cardComm}>{formatFcfa(c.commission_fcfa)} · {c.status === 'paid' ? 'Commission payée' : c.status === 'accepted' ? 'Accepté — en attente de vente' : c.status === 'proposed' ? 'En attente réponse vendeur' : c.status}</Text>
                </View>
                <Ionicons name={c.status === 'paid' ? 'checkmark-done-circle' : 'time-outline'} size={24} color={c.status === 'paid' ? C.success : C.gray400} />
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.cream },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.black, paddingBottom: 12, paddingHorizontal: 8 },
  back: { padding: 8, width: 42, alignItems: 'center' },
  title: { flex: 1, textAlign: 'center', color: C.gold, fontFamily: FONT.display, fontSize: 20 },
  wallet: { margin: 16, borderRadius: RADIUS.lg, padding: 18, alignItems: 'center' },
  walletLbl: { color: 'rgba(255,255,255,0.6)', fontFamily: FONT.medium, fontSize: 12 },
  walletVal: { color: C.gold, fontFamily: FONT.bold, fontSize: 30, marginTop: 6 },
  miniStat: { flex: 1, backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: RADIUS.sm, paddingVertical: 10, alignItems: 'center' },
  miniVal: { color: C.gold, fontFamily: FONT.bold, fontSize: 16 },
  miniLbl: { color: 'rgba(255,255,255,0.55)', fontFamily: FONT.medium, fontSize: 10, marginTop: 2 },
  sectionTitle: { fontFamily: FONT.display, fontSize: 19, color: C.black, marginTop: 8, marginBottom: 12 },
  card: { backgroundColor: C.white, borderRadius: RADIUS.md, padding: 14, marginBottom: 12, ...SHADOW.card },
  cardImg: { width: 70, height: 70, borderRadius: RADIUS.sm },
  cardTitle: { fontFamily: FONT.semi, fontSize: 14, color: C.black, lineHeight: 19 },
  cardPrice: { fontFamily: FONT.bold, fontSize: 15, color: C.orangeDark, marginTop: 3 },
  cardMeta: { fontFamily: FONT.regular, fontSize: 11.5, color: C.gray500, marginTop: 3 },
  cardComm: { fontFamily: FONT.semi, fontSize: 11.5, color: C.success, marginTop: 3 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  cta: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: C.gold, borderRadius: RADIUS.sm, paddingVertical: 10 },
  ctaTxt: { fontFamily: FONT.semi, fontSize: 12.5, color: C.black },
  emptyTxt: { fontFamily: FONT.regular, fontSize: 13.5, color: C.gray500, textAlign: 'center', lineHeight: 22, marginTop: 10 },
});
