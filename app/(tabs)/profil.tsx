import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/lib/auth';
import { formatFcfa } from '@/lib/utils';
import { supabase } from '@/lib/supabase';
import { C, FONT, RADIUS, SHADOW } from '@/lib/theme';

export default function Profil() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { profile, refreshProfile } = useAuth();
  const [counts, setCounts] = useState({ favs: 0, convs: 0 });
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    (async () => {
      if (!profile) return;
      const [f, c] = await Promise.all([
        supabase.from('favorites').select('product_id', { count: 'exact', head: true }).eq('user_id', profile.id),
        supabase.from('conversations').select('id', { count: 'exact', head: true }).or(`buyer_id.eq.${profile.id},seller_id.eq.${profile.id}`),
      ]);
      setCounts({ favs: f.count ?? 0, convs: c.count ?? 0 });
    })();
  }, [profile]);

  if (!profile) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <LinearGradient colors={[C.goldLight, C.goldDark]} style={styles.logo}>
          <Text style={styles.logoTxt}>A</Text>
        </LinearGradient>
        <Text style={styles.loginTitle}>Bienvenue sur ACHATIA</Text>
        <Text style={styles.loginTxt}>Connectez-vous pour acheter, vendre{'\n'}ou devenir Guideur.</Text>
        <Pressable onPress={() => router.push('/connexion')} style={styles.loginBtn}>
          <Text style={styles.loginBtnTxt}>Se connecter</Text>
        </Pressable>
        <Pressable onPress={() => router.push('/inscription')} style={styles.signupBtn}>
          <Text style={styles.signupTxt}>Créer un compte</Text>
        </Pressable>
      </View>
    );
  }

  const roleLabel = profile.is_pdg ? 'PDG / Direction' : profile.role.charAt(0).toUpperCase() + profile.role.slice(1);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={[C.black, '#221607']} style={styles.hero}>
          <View style={styles.avatarWrap}>
            <Text style={styles.avatarTxt}>{profile.full_name.charAt(0).toUpperCase()}</Text>
          </View>
          <Text style={styles.name}>{profile.full_name}</Text>
          <View style={styles.roleBadge}>
            <Ionicons name={profile.is_pdg ? 'diamond' : profile.role === 'vendeur' ? 'storefront' : 'bag'} size={12} color={C.gold} />
            <Text style={styles.roleTxt}>{roleLabel}</Text>
          </View>
          {profile.guideur_status === 'approuve' && (
            <View style={[styles.roleBadge, { marginTop: 6, backgroundColor: 'rgba(22,163,74,0.2)' }]}>
              <Ionicons name="checkmark-circle" size={12} color={C.success} />
              <Text style={[styles.roleTxt, { color: C.success }]}>Guideur officiel</Text>
            </View>
          )}
        </LinearGradient>

        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={styles.statVal}>{formatFcfa(profile.balance_fcfa)}</Text>
            <Text style={styles.statLbl}>Solde portefeuille</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statVal}>{counts.favs}</Text>
            <Text style={styles.statLbl}>Favoris</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statVal}>{counts.convs}</Text>
            <Text style={styles.statLbl}>Conversations</Text>
          </View>
        </View>

        <View style={styles.menu}>
          <MenuItem icon="wallet-outline" label="Portefeuille & Retraits" onPress={() => router.push('/portefeuille')} />
          <MenuItem icon="add-circle-outline" label="Publier un produit" onPress={() => router.push('/publier')} />
          <MenuItem icon="storefront-outline" label="Espace Vendeur" onPress={() => router.push('/vendeur-dashboard')} />
          <MenuItem icon="compass-outline" label="Devenir Guideur" onPress={() => router.push('/guideur')} />
          {profile.guideur_status === 'approuve' && (
            <MenuItem icon="ribbon-outline" label="Tableau Guideur" onPress={() => router.push('/guideur-dashboard')} />
          )}
          {profile.is_admin && <MenuItem icon="shield-checkmark-outline" label="Administration" onPress={() => router.push('/admin')} />}
        </View>

        <Pressable
          style={styles.logout}
          onPress={async () => {
            await supabase.auth.signOut();
            await refreshProfile();
          }}
        >
          {loggingOut ? <ActivityIndicator color={C.error} /> : <Text style={styles.logoutTxt}>Se déconnecter</Text>}
        </Pressable>
      </ScrollView>
    </View>
  );
}

function MenuItem({ icon, label, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }) {
  return (
    <Pressable style={styles.menuItem} onPress={onPress}>
      <View style={styles.menuIcon}>
        <Ionicons name={icon} size={20} color={C.goldDark} />
      </View>
      <Text style={styles.menuLabel}>{label}</Text>
      <Ionicons name="chevron-forward" size={18} color={C.gray400} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.cream },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: C.cream },
  hero: { alignItems: 'center', paddingBottom: 28, paddingTop: 34, borderBottomLeftRadius: RADIUS.xl, borderBottomRightRadius: RADIUS.xl },
  avatarWrap: { width: 84, height: 84, borderRadius: 42, borderWidth: 2.5, borderColor: C.gold, alignItems: 'center', justifyContent: 'center', backgroundColor: C.blackSoft },
  avatarTxt: { color: C.gold, fontFamily: FONT.display, fontSize: 34 },
  name: { color: C.white, fontFamily: FONT.display, fontSize: 22, marginTop: 12 },
  roleBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(212,175,55,0.15)', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5, marginTop: 8 },
  roleTxt: { color: C.gold, fontFamily: FONT.semi, fontSize: 11, letterSpacing: 0.5 },
  statsRow: { flexDirection: 'row', paddingHorizontal: 16, marginTop: -18, gap: 10 },
  stat: { flex: 1, backgroundColor: C.white, borderRadius: RADIUS.md, padding: 14, alignItems: 'center', ...SHADOW.card },
  statVal: { fontFamily: FONT.bold, fontSize: 13, color: C.black, textAlign: 'center' },
  statLbl: { fontFamily: FONT.regular, fontSize: 10, color: C.gray500, marginTop: 3, textAlign: 'center' },
  menu: { marginHorizontal: 16, marginTop: 18, backgroundColor: C.white, borderRadius: RADIUS.lg, overflow: 'hidden', ...SHADOW.card },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 15, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.gray100 },
  menuIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: C.orangeSoft, alignItems: 'center', justifyContent: 'center' },
  menuLabel: { flex: 1, fontFamily: FONT.semi, fontSize: 14, color: C.black },
  logout: { marginTop: 22, alignSelf: 'center' },
  logoutTxt: { color: C.error, fontFamily: FONT.semi, fontSize: 14 },
  logo: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', ...SHADOW.gold },
  logoTxt: { color: C.black, fontFamily: FONT.display, fontSize: 36 },
  loginTitle: { fontFamily: FONT.display, fontSize: 22, color: C.black, marginTop: 16 },
  loginTxt: { fontFamily: FONT.regular, fontSize: 13, color: C.gray500, textAlign: 'center', marginTop: 6, lineHeight: 20 },
  loginBtn: { marginTop: 20, backgroundColor: C.black, borderRadius: 14, paddingHorizontal: 34, paddingVertical: 14 },
  loginBtnTxt: { color: C.gold, fontFamily: FONT.semi, fontSize: 14 },
  signupBtn: { marginTop: 10, paddingVertical: 10 },
  signupTxt: { color: C.orangeDark, fontFamily: FONT.bold, fontSize: 14 },
});
