import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LuxButton } from '@/components/LuxButton';
import { supabase } from '@/lib/supabase';
import { C, FONT, RADIUS, SHADOW } from '@/lib/theme';

const ROLES = [
  { key: 'acheteur', label: 'Acheteur', desc: 'Découvrir, acheter, négocier', icon: 'bag-outline' as const },
  { key: 'vendeur', label: 'Vendeur', desc: 'Publier des produits, vendre', icon: 'storefront-outline' as const },
];

export default function Inscription() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Cotonou');
  const [role, setRole] = useState<'acheteur' | 'vendeur'>('acheteur');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const signup = async () => {
    setError('');
    if (!fullName.trim() || !email.trim() || password.length < 6) {
      setError('Remplissez tous les champs (mot de passe : 6 caractères minimum).');
      return;
    }
    setBusy(true);
    const { data, error: e } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: { data: { full_name: fullName.trim() } },
    });
    setBusy(false);
    if (e) {
      setError(e.message === 'User already registered' ? 'Un compte existe déjà avec cet email.' : 'Inscription impossible pour le moment.');
      return;
    }
    if (data.user) {
      await supabase.from('profiles').update({ full_name: fullName.trim(), phone, city, role }).eq('id', data.user.id);
    }
    router.replace('/(tabs)');
  };

  return (
    <LinearGradient colors={[C.black, '#1A1208']} style={[styles.root, { paddingTop: insets.top + 10 }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable onPress={() => router.back()} style={styles.back}>
          <Ionicons name="arrow-back" size={24} color={C.gold} />
        </Pressable>
        <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
          <Text style={styles.title}>Créer un compte</Text>
          <Text style={styles.sub}>Rejoignez la marketplace de luxe du Bénin</Text>

          <View style={styles.card}>
            {error !== '' && (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={16} color={C.error} />
                <Text style={styles.errorTxt}>{error}</Text>
              </View>
            )}
            <Text style={styles.label}>Je suis…</Text>
            <View style={styles.roleRow}>
              {ROLES.map((r) => (
                <TouchableOpacity
                  key={r.key}
                  onPress={() => setRole(r.key as 'acheteur' | 'vendeur')}
                  style={[styles.roleCard, role === r.key && styles.roleOn]}
                >
                  <Ionicons name={r.icon} size={24} color={role === r.key ? C.goldDark : C.gray500} />
                  <Text style={[styles.roleLabel, role === r.key && { color: C.black }]}>{r.label}</Text>
                  <Text style={styles.roleDesc}>{r.desc}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.label}>Nom complet</Text>
            <TextInput placeholder="Ex : Awa Kponou" placeholderTextColor={C.gray400} value={fullName} onChangeText={setFullName} style={styles.input} />
            <Text style={styles.label}>Téléphone</Text>
            <TextInput placeholder="+229 97 00 00 00" placeholderTextColor={C.gray400} keyboardType="phone-pad" value={phone} onChangeText={setPhone} style={styles.input} />
            <Text style={styles.label}>Ville</Text>
            <TextInput placeholder="Cotonou" placeholderTextColor={C.gray400} value={city} onChangeText={setCity} style={styles.input} />
            <Text style={styles.label}>Email</Text>
            <TextInput placeholder="vous@exemple.com" placeholderTextColor={C.gray400} autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} style={styles.input} />
            <Text style={styles.label}>Mot de passe</Text>
            <TextInput placeholder="6 caractères minimum" placeholderTextColor={C.gray400} secureTextEntry value={password} onChangeText={setPassword} style={styles.input} />
            <LuxButton title="Créer mon compte" onPress={signup} disabled={busy} />
            <Pressable onPress={() => router.push('/connexion')} style={styles.switchBtn}>
              <Text style={styles.switchTxt}>
                Déjà un compte ? <Text style={styles.switchLink}>Se connecter</Text>
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  back: { padding: 18 },
  title: { color: C.gold, fontFamily: FONT.display, fontSize: 30, paddingHorizontal: 24, marginTop: 4 },
  sub: { color: 'rgba(255,255,255,0.6)', fontFamily: FONT.light, fontSize: 12, paddingHorizontal: 24, marginTop: 6, marginBottom: 20 },
  card: { flex: 1, backgroundColor: C.white, borderTopLeftRadius: RADIUS.xl, borderTopRightRadius: RADIUS.xl, paddingHorizontal: 24, paddingTop: 26 },
  label: { fontFamily: FONT.semi, fontSize: 12, color: C.gray700, marginBottom: 6, marginTop: 4 },
  input: { backgroundColor: C.gray50, borderWidth: 1, borderColor: C.gray200, borderRadius: RADIUS.sm, paddingHorizontal: 16, paddingVertical: 13, fontSize: 15, fontFamily: FONT.regular, color: C.black, marginBottom: 14 },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.errorSoft, borderRadius: RADIUS.sm, padding: 10, marginBottom: 12 },
  errorTxt: { color: C.error, fontFamily: FONT.medium, fontSize: 13, flex: 1 },
  roleRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  roleCard: { flex: 1, borderWidth: 1.5, borderColor: C.gray200, borderRadius: RADIUS.md, padding: 14, alignItems: 'center' },
  roleOn: { borderColor: C.gold, backgroundColor: C.orangeSoft },
  roleLabel: { fontFamily: FONT.bold, fontSize: 14, color: C.gray700, marginTop: 8 },
  roleDesc: { fontFamily: FONT.regular, fontSize: 10, color: C.gray500, textAlign: 'center', marginTop: 4, lineHeight: 14 },
  switchBtn: { alignItems: 'center', marginTop: 18 },
  switchTxt: { color: C.gray500, fontFamily: FONT.regular, fontSize: 14 },
  switchLink: { color: C.orangeDark, fontFamily: FONT.bold },
});
