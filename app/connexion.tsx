import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LuxButton } from '@/components/LuxButton';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { C, FONT, RADIUS, SHADOW } from '@/lib/theme';

export default function Connexion() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { refreshProfile } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const login = async () => {
    setError('');
    const { error: e } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (e) {
      setError('Email ou mot de passe incorrect.');
      return;
    }
    await refreshProfile();
    router.replace('/(tabs)');
  };

  return (
    <LinearGradient colors={[C.black, '#1A1208']} style={[styles.root, { paddingTop: insets.top + 20 }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable onPress={() => router.back()} style={styles.back}>
          <Ionicons name="close" size={26} color={C.gold} />
        </Pressable>

        <View style={styles.logoWrap}>
          <View style={styles.logoCircle}>
            <Text style={styles.logoTxt}>A</Text>
          </View>
          <Text style={styles.brand}>ACHATIA</Text>
          <Text style={styles.tag}>Acheter – Vendre – Aider à vendre – Gagner</Text>
        </View>

        <View style={[styles.card, { paddingBottom: insets.bottom + 24 }]}>
          <Text style={styles.title}>Bon retour</Text>
          {error !== '' && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={16} color={C.error} />
              <Text style={styles.errorTxt}>{error}</Text>
            </View>
          )}
          <TextInput
            placeholder="Adresse email"
            placeholderTextColor={C.gray400}
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
            style={styles.input}
          />
          <TextInput
            placeholder="Mot de passe"
            placeholderTextColor={C.gray400}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            style={styles.input}
          />
          <LuxButton title="Se connecter" onPress={login} />
          <Pressable onPress={() => router.push('/inscription')} style={styles.switchBtn}>
            <Text style={styles.switchTxt}>
              Pas encore de compte ? <Text style={styles.switchLink}>Créer un compte</Text>
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  back: { alignSelf: 'flex-end', padding: 18 },
  logoWrap: { alignItems: 'center', marginTop: 20, marginBottom: 26 },
  logoCircle: { width: 76, height: 76, borderRadius: 38, borderWidth: 2, borderColor: C.gold, alignItems: 'center', justifyContent: 'center', ...SHADOW.gold },
  logoTxt: { color: C.gold, fontFamily: FONT.display, fontSize: 36 },
  brand: { color: C.gold, fontFamily: FONT.display, fontSize: 30, letterSpacing: 6, marginTop: 12 },
  tag: { color: 'rgba(255,255,255,0.6)', fontFamily: FONT.light, fontSize: 11, marginTop: 6, letterSpacing: 0.5 },
  card: { flex: 1, backgroundColor: C.white, marginTop: 'auto', borderTopLeftRadius: RADIUS.xl, borderTopRightRadius: RADIUS.xl, paddingHorizontal: 24, paddingTop: 30 },
  title: { fontFamily: FONT.display, fontSize: 26, color: C.black, marginBottom: 18 },
  input: { backgroundColor: C.gray50, borderWidth: 1, borderColor: C.gray200, borderRadius: RADIUS.sm, paddingHorizontal: 16, paddingVertical: 14, fontSize: 15, fontFamily: FONT.regular, color: C.black, marginBottom: 14 },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.errorSoft, borderRadius: RADIUS.sm, padding: 10, marginBottom: 12 },
  errorTxt: { color: C.error, fontFamily: FONT.medium, fontSize: 13, flex: 1 },
  switchBtn: { alignItems: 'center', marginTop: 18 },
  switchTxt: { color: C.gray500, fontFamily: FONT.regular, fontSize: 14 },
  switchLink: { color: C.orangeDark, fontFamily: FONT.bold },
});
