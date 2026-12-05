import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LuxButton } from '@/components/LuxButton';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { C, FONT, RADIUS, SHADOW } from '@/lib/theme';
import type { ExamQuestion } from '@/lib/types';

const RULES = [
  'Tous les paiements et commissions passent par ACHATIA, jamais en dehors.',
  'Je ne mens jamais à un acheteur sur l’état d’un produit.',
  'Je signale toute annonce ou tout comportement suspect via le bouton Signaler.',
  'Ma commission n’est due qu’après une vente confirmée et payée dans l’application.',
  'Je garantis un comportement respectueux envers acheteurs et vendeurs.',
];

export default function Guideur() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile, refreshProfile } = useAuth();
  const [step, setStep] = useState<'intro' | 'rules' | 'exam' | 'result'>('intro');
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [qIndex, setQIndex] = useState(0);
  const [result, setResult] = useState<{ score: number; status: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.from('exam_questions').select('*').order('sort').then(({ data }) => {
      setQuestions((data as ExamQuestion[]) ?? []);
      setLoading(false);
    });
  }, []);

  if (!profile) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <Text style={styles.resultTitle}>Connectez-vous pour postuler</Text>
        <LuxButton title="Se connecter" onPress={() => router.push('/connexion')} style={{ alignSelf: 'center', marginTop: 18, paddingHorizontal: 30 }} />
      </View>
    );
  }

  if (profile.guideur_status === 'approuve') {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <LinearGradient colors={[C.goldLight, C.goldDark]} style={styles.okBadge}>
          <Ionicons name="ribbon" size={40} color={C.black} />
        </LinearGradient>
        <Text style={styles.resultTitle}>Vous êtes Guideur officiel</Text>
        <Text style={styles.resultSub}>Score d’examen : {profile.exam_score ?? '—'}%</Text>
        <LuxButton title="Ouvrir mon tableau Guideur" onPress={() => router.push('/guideur-dashboard')} style={{ alignSelf: 'center', marginTop: 20, paddingHorizontal: 24 }} />
      </View>
    );
  }

  if (loading) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator color={C.gold} size="large" />
      </View>
    );
  }

  const submitExam = async () => {
    setBusy(true);
    const payload: Record<string, number> = {};
    questions.forEach((q) => {
      const a = answers[q.id];
      if (a !== undefined) payload[q.id] = a;
    });
    const { data, error } = await supabase.rpc('submit_guideur_exam', { p_answers: payload });
    setBusy(false);
    if (error || !data) {
      Alert.alert('Erreur', 'Impossible de soumettre l’examen. Vérifiez votre connexion.');
      return;
    }
    const res = data as { score: number; status: string };
    setResult(res);
    await refreshProfile();
    setStep('result');
  };

  // ---------- EXAM ----------
  if (step === 'exam') {
    const q = questions[qIndex];
    const answered = answers[q.id] !== undefined;
    return (
      <View style={[styles.root, { paddingTop: insets.top + 10 }]}>
        <View style={styles.examHead}>
          <Text style={styles.examCount}>Question {qIndex + 1} / {questions.length}</Text>
          <View style={styles.examBarBg}>
            <View style={[styles.examBar, { width: `${((qIndex + 1) / questions.length) * 100}%` }]} />
          </View>
        </View>
        <ScrollView contentContainerStyle={{ padding: 20 }}>
          <Text style={styles.qText}>{q.question}</Text>
          {q.options.map((opt, i) => (
            <TouchableOpacity
              key={i}
              onPress={() => setAnswers((a) => ({ ...a, [q.id]: i }))}
              style={[styles.opt, answers[q.id] === i && styles.optOn]}
            >
              <Text style={[styles.optTxt, answers[q.id] === i && { color: C.black, fontFamily: FONT.semi }]}>{opt}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <View style={[styles.examFoot, { paddingBottom: insets.bottom + 16 }]}>
          {qIndex > 0 && (
            <Pressable onPress={() => setQIndex((i) => i - 1)} style={styles.prevBtn}>
              <Text style={styles.prevTxt}>Précédent</Text>
            </Pressable>
          )}
          {qIndex < questions.length - 1 ? (
            <LuxButton title="Suivant" onPress={() => setQIndex((i) => i + 1)} disabled={!answered} style={{ flex: 1 }} />
          ) : (
            <LuxButton title="Terminer l'examen" onPress={submitExam} disabled={!answered || busy} style={{ flex: 1 }} />
          )}
        </View>
      </View>
    );
  }

  // ---------- RESULT ----------
  if (step === 'result' && result) {
    const approved = result.status === 'approuve';
    const ambiguous = result.status === 'ambigue';
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <LinearGradient colors={approved ? [C.success, '#0E7A37'] : ambiguous ? [C.warning, C.orangeDark] : [C.error, '#9F1D1D']} style={styles.okBadge}>
          <Ionicons name={approved ? 'ribbon' : ambiguous ? 'time' : 'close'} size={40} color={C.white} />
        </LinearGradient>
        <Text style={styles.resultTitle}>
          {approved ? 'Guideur officiel !' : ambiguous ? 'En étude par le comité' : 'Non admis cette fois'}
        </Text>
        <Text style={styles.resultScore}>Score : {result.score}%</Text>
        <Text style={styles.resultSub}>
          {approved
            ? 'Félicitations ! Votre tableau de bord Guideur est activé.'
            : ambiguous
              ? 'Votre dossier contient des cas ambigus. Un administrateur va l’examiner sous 48h.'
              : 'Score minimum requis : 70% sans faute aux règles obligatoires. Vous pouvez retenter dans 7 jours.'}
        </Text>
        <LuxButton title="Retour à l'accueil" onPress={() => router.replace('/(tabs)')} style={{ alignSelf: 'center', marginTop: 24, paddingHorizontal: 30 }} />
      </View>
    );
  }

  // ---------- RULES ----------
  if (step === 'rules') {
    return (
      <View style={[styles.root, { paddingTop: insets.top + 10 }]}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
          <Text style={styles.title}>Règles d’or du Guideur</Text>
          {RULES.map((r, i) => (
            <View key={i} style={styles.ruleRow}>
              <Ionicons name="shield-checkmark" size={18} color={C.goldDark} />
              <Text style={styles.ruleTxt}>{r}</Text>
            </View>
          ))}
          <LuxButton title="J'accepte — Passer l'examen" onPress={() => setStep('exam')} style={{ marginTop: 20 }} />
        </ScrollView>
      </View>
    );
  }

  // ---------- INTRO ----------
  return (
    <View style={[styles.root, { paddingTop: insets.top + 10 }]}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <LinearGradient colors={['#1A1208', C.black]} style={styles.hero}>
          <Ionicons name="compass" size={44} color={C.gold} />
          <Text style={styles.heroTitle}>Devenir Guideur ACHATIA</Text>
          <Text style={styles.heroSub}>
            Aidez les vendeurs à vendre plus vite, connectez les acheteurs, et gagnez une commission sur chaque vente confirmée.
          </Text>
        </LinearGradient>

        <View style={styles.stepRow}>
          {['Candidature', 'Règles', 'Examen pratique', 'Décision'].map((s, i) => (
            <View key={i} style={styles.stepItem}>
              <View style={styles.stepNum}><Text style={styles.stepNumTxt}>{i + 1}</Text></View>
              <Text style={styles.stepLbl}>{s}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.pTxt}>
          L’examen est pratique : 10 situations réelles (vendeur injoignable, acheteur qui veut payer hors application, produit non conforme…).
          Score minimum : 70%, sans faute sur les règles obligatoires.
        </Text>
        <LuxButton title="Postuler maintenant" onPress={() => setStep('rules')} style={{ marginTop: 24 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.cream },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30, backgroundColor: C.cream },
  hero: { borderRadius: RADIUS.lg, padding: 24, alignItems: 'center', marginBottom: 20 },
  heroTitle: { color: C.gold, fontFamily: FONT.display, fontSize: 24, marginTop: 12, textAlign: 'center' },
  heroSub: { color: 'rgba(255,255,255,0.75)', fontFamily: FONT.regular, fontSize: 13, marginTop: 8, textAlign: 'center', lineHeight: 21 },
  stepRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 20 },
  stepItem: { alignItems: 'center', flex: 1 },
  stepNum: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  stepNumTxt: { fontFamily: FONT.bold, color: C.black, fontSize: 13 },
  stepLbl: { fontFamily: FONT.medium, fontSize: 9.5, color: C.gray700, marginTop: 6, textAlign: 'center' },
  pTxt: { fontFamily: FONT.regular, fontSize: 13.5, color: C.gray700, lineHeight: 22 },
  title: { fontFamily: FONT.display, fontSize: 24, color: C.black, marginBottom: 16 },
  ruleRow: { flexDirection: 'row', gap: 10, backgroundColor: C.white, borderRadius: RADIUS.md, padding: 14, marginBottom: 10, alignItems: 'center' },
  ruleTxt: { flex: 1, fontFamily: FONT.medium, fontSize: 13, color: C.black, lineHeight: 19 },
  examHead: { paddingHorizontal: 20 },
  examCount: { fontFamily: FONT.semi, fontSize: 13, color: C.gray500, marginBottom: 8 },
  examBarBg: { height: 6, borderRadius: 3, backgroundColor: C.gray200 },
  examBar: { height: 6, borderRadius: 3, backgroundColor: C.gold },
  qText: { fontFamily: FONT.semi, fontSize: 18, color: C.black, lineHeight: 26, marginBottom: 18 },
  opt: { backgroundColor: C.white, borderRadius: RADIUS.md, padding: 16, marginBottom: 10, borderWidth: 1.5, borderColor: C.gray200 },
  optOn: { borderColor: C.gold, backgroundColor: C.orangeSoft },
  optTxt: { fontFamily: FONT.regular, fontSize: 14, color: C.gray700, lineHeight: 20 },
  examFoot: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingTop: 10, backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.gray100 },
  prevBtn: { justifyContent: 'center', paddingHorizontal: 18 },
  prevTxt: { fontFamily: FONT.semi, color: C.gray500, fontSize: 14 },
  okBadge: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center', ...SHADOW.gold },
  resultTitle: { fontFamily: FONT.display, fontSize: 24, color: C.black, marginTop: 18, textAlign: 'center' },
  resultScore: { fontFamily: FONT.bold, fontSize: 18, color: C.orangeDark, marginTop: 8 },
  resultSub: { fontFamily: FONT.regular, fontSize: 13.5, color: C.gray500, marginTop: 10, textAlign: 'center', lineHeight: 21, paddingHorizontal: 20 },
});
