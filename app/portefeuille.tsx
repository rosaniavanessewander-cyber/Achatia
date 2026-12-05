import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LuxButton } from '@/components/LuxButton';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { C, FONT, RADIUS, SHADOW } from '@/lib/theme';
import { formatFcfa } from '@/lib/utils';
import type { WalletTransaction } from '@/lib/types';

export default function Portefeuille() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile, refreshProfile } = useAuth();
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'mtn' | 'moov'>('mtn');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [txs, setTxs] = useState<WalletTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [withdrawing, setWithdrawing] = useState(false);

  const load = useCallback(async () => {
    if (!profile) return;
    const { data } = await supabase
      .from('wallet_transactions')
      .select('*')
      .eq('user_id', profile.id)
      .order('created_at', { ascending: false })
      .limit(30);
    setTxs((data as WalletTransaction[]) ?? []);
    setLoading(false);
  }, [profile]);

  useEffect(() => {
    load();
  }, [load]);

  if (!profile) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <Text style={styles.emptyTxt}>Connectez-vous pour accéder à votre portefeuille.</Text>
        <LuxButton title="Se connecter" onPress={() => router.push('/connexion')} style={{ alignSelf: 'center', marginTop: 16, paddingHorizontal: 30 }} />
      </View>
    );
  }

  const withdraw = async () => {
    const amt = Number(amount.replace(/\D/g, ''));
    if (!amt) {
      Alert.alert('Montant', 'Choisissez un montant à retirer.');
      return;
    }
    setWithdrawing(true);
    const { data, error } = await supabase.rpc('request_withdrawal', { p_amount: amt, p_method: method, p_phone: phone });
    setWithdrawing(false);
    const res = (data ?? {}) as { ok?: boolean; error?: string; new_balance?: number };
    if (error || res.error) {
      const msgs: Record<string, string> = {
        solde_insuffisant: 'Solde insuffisant pour ce retrait.',
        montant_minimum_1000: 'Le retrait minimum est de 1 000 FCFA.',
        operateur_invalide: 'Choisissez MTN MoMo ou Moov Money.',
      };
      Alert.alert('Retrait refusé', msgs[res.error ?? ''] ?? 'Le retrait a échoué, réessayez.');
      return;
    }
    await refreshProfile();
    setAmount('');
    Alert.alert('Argent envoyé', `${formatFcfa(amt)} arrive instantanément sur votre ${method === 'mtn' ? 'MTN MoMo' : 'Moov Money'} ${phone}.`);
    load();
  };

  const label: Record<string, string> = {
    sale: 'Vente', commission: 'Commission', boost: 'Boost', withdrawal: 'Retrait', order_payment: 'Achat', bonus: 'Bonus',
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.back}>
          <Ionicons name="chevron-back" size={26} color={C.gold} />
        </Pressable>
        <Text style={styles.title}>Portefeuille</Text>
        <View style={{ width: 42 }} />
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={['#1A1208', C.black]} style={styles.balanceCard}>
          <Text style={styles.balanceLbl}>Solde disponible</Text>
          <Text style={styles.balanceVal}>{formatFcfa(profile.balance_fcfa)}</Text>
          {profile.is_pdg && <Text style={styles.pdgTag}>Portefeuille PDG — revenus automatiques (7% + boosts)</Text>}
        </LinearGradient>

        <View style={styles.withdrawCard}>
          <Text style={styles.wTitle}>Retrait instantané Mobile Money</Text>
          <View style={styles.amountRow}>
            {[1000, 5000, 10000, 25000].map((a) => (
              <TouchableOpacity key={a} onPress={() => setAmount(String(a))} style={[styles.amountChip, Number(amount) === a && styles.amountOn]}>
                <Text style={[styles.amountTxt, Number(amount) === a && { color: C.gold }]}>{a.toLocaleString('fr-FR')}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            placeholder="Ou montant exact (FCFA)"
            placeholderTextColor={C.gray400}
            keyboardType="numeric"
            value={amount}
            onChangeText={setAmount}
            style={styles.input}
          />
          <View style={styles.opRow}>
            {([['mtn', 'MTN MoMo', '#FFCC00'], ['moov', 'Moov Money', '#F97316']] as const).map(([k, lbl, col]) => (
              <TouchableOpacity key={k} onPress={() => setMethod(k)} style={[styles.opCard, method === k && { borderColor: col, borderWidth: 2 }]}>
                <View style={[styles.opLogo, { backgroundColor: col }]}>
                  <Text style={styles.opLogoTxt}>{k === 'mtn' ? 'MTN' : 'MOOV'}</Text>
                </View>
                <Text style={styles.opLbl}>{lbl}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            placeholder="Numéro Mobile Money (+229…)"
            placeholderTextColor={C.gray400}
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
            style={styles.input}
          />
          <LuxButton title="RETIRER" onPress={withdraw} disabled={withdrawing} variant="orange" />
          <Text style={styles.feeTxt}>Argent reçu instantanément. Aucune approbation manuelle.</Text>
        </View>

        <Text style={styles.sectionTitle}>Historique</Text>
        {loading ? (
          <ActivityIndicator color={C.gold} style={{ marginTop: 20 }} />
        ) : txs.length === 0 ? (
          <Text style={styles.emptyTxt}>Aucune transaction pour le moment.</Text>
        ) : (
          txs.map((t) => (
            <View key={t.id} style={styles.txRow}>
              <View style={[styles.txIcon, t.type === 'withdrawal' && { backgroundColor: C.errorSoft }]}>
                <Ionicons
                  name={t.type === 'withdrawal' ? 'arrow-up' : t.type === 'boost' ? 'flash' : t.type === 'commission' ? 'ribbon' : 'arrow-down'}
                  size={16}
                  color={t.type === 'withdrawal' ? C.error : C.success}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.txLabel}>{label[t.type] ?? t.type} — {t.label}</Text>
                <Text style={styles.txDate}>{new Date(t.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</Text>
              </View>
              <Text style={[styles.txAmount, { color: t.type === 'withdrawal' || t.type === 'boost' ? C.error : C.success }]}>
                {t.type === 'withdrawal' ? '−' : '+'}{formatFcfa(t.amount_fcfa)}
              </Text>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.cream },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.black, paddingBottom: 12, paddingHorizontal: 8 },
  back: { padding: 8, width: 42, alignItems: 'center' },
  title: { flex: 1, textAlign: 'center', color: C.gold, fontFamily: FONT.display, fontSize: 20 },
  balanceCard: { margin: 16, borderRadius: RADIUS.xl, padding: 26, alignItems: 'center' },
  balanceLbl: { color: 'rgba(255,255,255,0.6)', fontFamily: FONT.medium, fontSize: 13 },
  balanceVal: { color: C.gold, fontFamily: FONT.bold, fontSize: 40, marginTop: 8 },
  pdgTag: { color: 'rgba(233,199,103,0.8)', fontFamily: FONT.medium, fontSize: 11, marginTop: 8, textAlign: 'center' },
  withdrawCard: { backgroundColor: C.white, marginHorizontal: 16, borderRadius: RADIUS.lg, padding: 18, ...SHADOW.card },
  wTitle: { fontFamily: FONT.display, fontSize: 18, color: C.black, marginBottom: 14 },
  amountRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  amountChip: { flex: 1, borderRadius: RADIUS.sm, borderWidth: 1, borderColor: C.gray200, paddingVertical: 9, alignItems: 'center', backgroundColor: C.gray50 },
  amountOn: { backgroundColor: C.black, borderColor: C.black },
  amountTxt: { fontFamily: FONT.semi, fontSize: 12.5, color: C.gray700 },
  input: { backgroundColor: C.gray50, borderWidth: 1, borderColor: C.gray200, borderRadius: RADIUS.sm, paddingHorizontal: 14, paddingVertical: 12, fontFamily: FONT.regular, fontSize: 14, color: C.black, marginBottom: 12 },
  opRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  opCard: { flex: 1, alignItems: 'center', borderRadius: RADIUS.sm, borderWidth: 1, borderColor: C.gray200, paddingVertical: 12 },
  opLogo: { borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  opLogoTxt: { fontFamily: FONT.bold, fontSize: 10, color: C.black },
  opLbl: { fontFamily: FONT.semi, fontSize: 11, color: C.gray700, marginTop: 6 },
  feeTxt: { fontFamily: FONT.regular, fontSize: 11, color: C.gray500, textAlign: 'center', marginTop: 10 },
  sectionTitle: { fontFamily: FONT.display, fontSize: 19, color: C.black, marginLeft: 16, marginTop: 22, marginBottom: 10 },
  txRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.white, marginHorizontal: 16, borderRadius: RADIUS.md, padding: 13, marginBottom: 8 },
  txIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.successSoft, alignItems: 'center', justifyContent: 'center' },
  txLabel: { fontFamily: FONT.semi, fontSize: 12.5, color: C.black, flexWrap: 'wrap' },
  txDate: { fontFamily: FONT.regular, fontSize: 11, color: C.gray500, marginTop: 2 },
  txAmount: { fontFamily: FONT.bold, fontSize: 13 },
  emptyTxt: { fontFamily: FONT.regular, fontSize: 13.5, color: C.gray500, textAlign: 'center', marginTop: 20 },
});
