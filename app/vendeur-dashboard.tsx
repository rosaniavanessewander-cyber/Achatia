import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LuxButton } from '@/components/LuxButton';
import { useAuth } from '@/lib/auth';
import { BOOST_PACKS } from '@/lib/types';
import { supabase } from '@/lib/supabase';
import { C, FONT, RADIUS, SHADOW } from '@/lib/theme';
import { formatFcfa } from '@/lib/utils';
import type { GuideurCollaboration, Product } from '@/lib/types';

type Tab = 'actives' | 'vendus' | 'guideurs';

export default function VendeurDashboard() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();
  const [tab, setTab] = useState<Tab>('actives');
  const [products, setProducts] = useState<Product[]>([]);
  const [collabs, setCollabs] = useState<GuideurCollaboration[]>([]);
  const [loading, setLoading] = useState(true);
  const [boosting, setBoosting] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!profile) return;
    const [p, c] = await Promise.all([
      supabase
        .from('products')
        .select('*, categories(name)')
        .eq('seller_id', profile.id)
        .neq('status', 'deleted')
        .order('created_at', { ascending: false }),
      supabase
        .from('guideur_collaborations')
        .select('*, product:products(id, title, images, price_fcfa), guideur:profiles!guideur_collaborations_guideur_id_fkey(id, full_name)')
        .eq('seller_id', profile.id)
        .order('created_at', { ascending: false }),
    ]);
    setProducts((p.data as Product[]) ?? []);
    setCollabs((c.data as GuideurCollaboration[]) ?? []);
    setLoading(false);
  }, [profile]);

  useEffect(() => {
    load();
  }, [load]);

  if (!profile) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <Text style={styles.emptyTxt}>Connectez-vous pour accéder à votre espace vendeur.</Text>
        <LuxButton title="Se connecter" onPress={() => router.push('/connexion')} style={{ alignSelf: 'center', marginTop: 16, paddingHorizontal: 30 }} />
      </View>
    );
  }

  const actives = products.filter((p) => p.status === 'active' || p.status === 'paused');
  const sold = products.filter((p) => p.status === 'sold');
  const boostActive = (p: Product) => p.boost_until && new Date(p.boost_until) > new Date();

  const setStatus = async (p: Product, status: string) => {
    await supabase.from('products').update({ status }).eq('id', p.id);
    load();
  };

  const deleteProduct = (p: Product) => {
    Alert.alert('Supprimer', 'Supprimer définitivement cette annonce ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: async () => {
          await supabase.from('products').update({ status: 'deleted' }).eq('id', p.id);
          load();
        },
      },
    ]);
  };

  const buyBoost = async (p: Product, pack: (typeof BOOST_PACKS)[number]) => {
    setBoosting(p.id + pack.key);
    const { data, error } = await supabase.rpc('pay_for_boost', { p_product: p.id, p_package: pack.key });
    setBoosting(null);
    if (error || (data as { error?: string })?.error) {
      Alert.alert('Paiement échoué', 'Le paiement FedaPay (MTN MoMo / Moov Money) n’a pas abouti. Réessayez.');
      return;
    }
    Alert.alert('Boost activé', `Votre annonce est boostée ${pack.label} dès maintenant. Le paiement de ${formatFcfa(pack.price)} a été débité via FedaPay.`);
    load();
  };

  const respondCollab = async (c: GuideurCollaboration, accept: boolean) => {
    await supabase.from('guideur_collaborations').update({ status: accept ? 'accepted' : 'refused' }).eq('id', c.id);
    load();
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back}>
          <Ionicons name="chevron-back" size={26} color={C.gold} />
        </Pressable>
        <Text style={styles.title}>Espace Vendeur</Text>
        <Pressable onPress={() => router.push('/publier')} style={styles.back}>
          <Ionicons name="add-circle" size={26} color={C.gold} />
        </Pressable>
      </View>

      <LinearGradient colors={['#1A1208', C.black]} style={styles.wallet}>
        <Text style={styles.walletLbl}>Gains (93% des ventes)</Text>
        <Text style={styles.walletVal}>{formatFcfa(profile.balance_fcfa)}</Text>
        <LuxButton title="RETIRER vers Mobile Money" onPress={() => router.push('/portefeuille')} style={{ marginTop: 12 }} variant="orange" />
      </LinearGradient>

      <View style={styles.tabs}>
        {([['actives', `Annonces (${actives.length})`], ['vendus', `Vendues (${sold.length})`], ['guideurs', `Guideurs (${collabs.length})`]] as [Tab, string][]).map(([key, label]) => (
          <Pressable key={key} onPress={() => setTab(key)} style={[styles.tab, tab === key && styles.tabOn]}>
            <Text style={[styles.tabTxt, tab === key && styles.tabTxtOn]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={C.gold} size="large" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
          {tab === 'actives' && actives.map((p) => (
            <View key={p.id} style={styles.card}>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                {p.images?.[0] ? <Image source={{ uri: p.images[0] }} style={styles.cardImg} /> : <View style={[styles.cardImg, { backgroundColor: C.gray100 }]} />}
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={2} style={styles.cardTitle}>{p.title}</Text>
                  <Text style={styles.cardPrice}>{formatFcfa(p.price_fcfa)}</Text>
                  <Text style={styles.cardMeta}>
                    {p.status === 'paused' ? 'En pause' : 'Active'} · Vues : {p.views + p.boost_views}
                    {boostActive(p) ? ` · Boosté jusqu'au ${new Date(p.boost_until!).toLocaleDateString('fr-FR')}` : ''}
                  </Text>
                  {p.commission_fcfa > 0 && <Text style={styles.cardComm}>Commission guideur : {formatFcfa(p.commission_fcfa)}</Text>}
                </View>
              </View>
              <View style={styles.actions}>
                {p.status === 'active' ? (
                  <ActionBtn icon="pause" label="Pause" onPress={() => setStatus(p, 'paused')} />
                ) : (
                  <ActionBtn icon="play" label="Réactiver" onPress={() => setStatus(p, 'active')} />
                )}
                <ActionBtn icon="flash" label="Booster" onPress={() => buyBoost(p, BOOST_PACKS[0])} highlight />
                <ActionBtn icon="trash" label="Supprimer" onPress={() => deleteProduct(p)} danger />
              </View>
              {boosting === p.id + BOOST_PACKS[0].key && <ActivityIndicator color={C.orange} style={{ marginTop: 8 }} />}
            </View>
          ))}

          {tab === 'vendus' && (sold.length === 0 ? <Text style={styles.emptyTxt}>Aucune vente pour le moment.</Text> : sold.map((p) => (
            <View key={p.id} style={styles.card}>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                {p.images?.[0] ? <Image source={{ uri: p.images[0] }} style={styles.cardImg} /> : <View style={[styles.cardImg, { backgroundColor: C.gray100 }]} />}
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={2} style={styles.cardTitle}>{p.title}</Text>
                  <Text style={styles.cardPrice}>{formatFcfa(p.price_fcfa)}</Text>
                  <Text style={styles.cardMeta}>Vendu le {new Date(p.created_at).toLocaleDateString('fr-FR')}</Text>
                </View>
                <Ionicons name="checkmark-circle" size={26} color={C.success} />
              </View>
            </View>
          )))}

          {tab === 'guideurs' && (collabs.length === 0 ? <Text style={styles.emptyTxt}>Aucune demande de collaboration.{'\n'}Les guideurs intéressés apparaîtront ici.</Text> : collabs.map((c) => (
            <View key={c.id} style={styles.card}>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <View style={styles.collabAvatar}>
                  <Text style={styles.collabAvatarTxt}>{c.guideur?.full_name?.charAt(0)?.toUpperCase() ?? 'G'}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>{c.guideur?.full_name ?? 'Guideur'}</Text>
                  <Text numberOfLines={1} style={styles.cardMeta}>{c.product?.title}</Text>
                  <Text style={styles.cardComm}>Commission proposée : {formatFcfa(c.commission_fcfa)}</Text>
                </View>
              </View>
              {c.status === 'proposed' && (
                <View style={[styles.actions, { marginTop: 12 }]}>
                  <ActionBtn icon="checkmark" label="Accepter" onPress={() => respondCollab(c, true)} highlight />
                  <ActionBtn icon="close" label="Refuser" onPress={() => respondCollab(c, false)} danger />
                </View>
              )}
              {c.status !== 'proposed' && <Text style={styles.cardMeta}>Statut : {c.status}</Text>}
            </View>
          )))}
        </ScrollView>
      )}
    </View>
  );
}

function ActionBtn({ icon, label, onPress, danger, highlight }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; danger?: boolean; highlight?: boolean }) {
  return (
    <Pressable onPress={onPress} style={[styles.actionBtn, danger && { borderColor: C.error }, highlight && { backgroundColor: C.orangeSoft, borderColor: C.orange }]}>
      <Ionicons name={icon} size={14} color={danger ? C.error : highlight ? C.orangeDark : C.gray700} />
      <Text style={[styles.actionTxt, danger && { color: C.error }]}>{label}</Text>
    </Pressable>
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
  tabs: { flexDirection: 'row', paddingHorizontal: 16, gap: 8, marginBottom: 8 },
  tab: { flex: 1, paddingVertical: 9, borderRadius: 20, backgroundColor: C.white, alignItems: 'center', borderWidth: 1, borderColor: C.gray200 },
  tabOn: { backgroundColor: C.black, borderColor: C.black },
  tabTxt: { fontFamily: FONT.semi, fontSize: 11.5, color: C.gray700 },
  tabTxtOn: { color: C.gold },
  card: { backgroundColor: C.white, borderRadius: RADIUS.md, padding: 14, marginBottom: 12, ...SHADOW.card },
  cardImg: { width: 70, height: 70, borderRadius: RADIUS.sm },
  cardTitle: { fontFamily: FONT.semi, fontSize: 14, color: C.black, lineHeight: 19 },
  cardPrice: { fontFamily: FONT.bold, fontSize: 15, color: C.orangeDark, marginTop: 3 },
  cardMeta: { fontFamily: FONT.regular, fontSize: 11.5, color: C.gray500, marginTop: 3 },
  cardComm: { fontFamily: FONT.medium, fontSize: 11.5, color: C.success, marginTop: 3 },
  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 10, borderWidth: 1, borderColor: C.gray200, paddingHorizontal: 10, paddingVertical: 7 },
  actionTxt: { fontFamily: FONT.semi, fontSize: 11, color: C.gray700 },
  collabAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.black, alignItems: 'center', justifyContent: 'center' },
  collabAvatarTxt: { color: C.gold, fontFamily: FONT.bold, fontSize: 17 },
  emptyTxt: { fontFamily: FONT.regular, fontSize: 13.5, color: C.gray500, textAlign: 'center', lineHeight: 22, marginTop: 30 },
});
