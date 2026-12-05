import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LuxButton } from '@/components/LuxButton';
import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { C, FONT, RADIUS } from '@/lib/theme';
import { CITIES } from '@/lib/search';
import type { Category } from '@/lib/types';

export default function Publier() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { profile } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [subcategory, setSubcategory] = useState('');
  const [condition, setCondition] = useState<'neuf' | 'occasion'>('neuf');
  const [location, setLocation] = useState('Cotonou');
  const [commission, setCommission] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.from('categories').select('*').order('sort').then(({ data }) => setCategories((data as Category[]) ?? []));
  }, []);

  const pickImages = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Permission', 'Autorisez l’accès à la galerie pour ajouter des photos.');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 5,
      quality: 0.7,
    });
    if (!res.canceled) {
      setImages((prev) => [...prev, ...res.assets.map((a) => a.uri)].slice(0, 5));
    }
  };

  const submit = async () => {
    if (!profile) return;
    setError('');
    if (!title.trim() || !price || images.length === 0 || !categoryId) {
      setError('Titre, prix, catégorie et au moins 1 photo sont obligatoires.');
      return;
    }
    setBusy(true);
    const uploaded: string[] = [];
    for (let i = 0; i < images.length; i++) {
      const res = await fetch(images[i]);
      const blob = await res.blob();
      const ext = images[i].split('.').pop()?.toLowerCase() ?? 'jpg';
      const path = `${profile.id}/${Date.now()}_${i}.${ext}`;
      const { error: upErr } = await supabase.storage.from('achatia-media').upload(path, blob, { contentType: blob.type || `image/${ext}` });
      if (!upErr) {
        const { data: pub } = supabase.storage.from('achatia-media').getPublicUrl(path);
        uploaded.push(pub.data.publicUrl);
      }
    }
    const { error: insErr } = await supabase.from('products').insert({
      seller_id: profile.id,
      title: title.trim(),
      description: description.trim(),
      price_fcfa: Number(price.replace(/\D/g, '')),
      category_id: categoryId,
      subcategory: subcategory.trim(),
      condition,
      location,
      images: uploaded.length ? uploaded : images,
      commission_fcfa: Number(commission.replace(/\D/g, '')) || 0,
      is_pdg_product: profile.is_pdg,
      is_admin_product: profile.is_admin,
    });
    setBusy(false);
    if (insErr) {
      setError('Publication impossible : vérifiez votre connexion et réessayez.');
      return;
    }
    Alert.alert('Publié', 'Votre annonce est en ligne.', [{ text: 'OK', onPress: () => router.replace('/vendeur-dashboard') }]);
  };

  if (!profile) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <Text style={styles.loginTitle}>Connectez-vous pour publier</Text>
        <LuxButton title="Se connecter" onPress={() => router.push('/connexion')} style={{ alignSelf: 'center', marginTop: 18, paddingHorizontal: 30 }} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={() => router.back()} style={styles.back}>
          <Ionicons name="close" size={26} color={C.gold} />
        </Pressable>
        <Text style={styles.title}>Publier un produit</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 50 }} keyboardShouldPersistTaps="handled">
        {error !== '' && (
          <View style={styles.errorBox}>
            <Ionicons name="alert-circle" size={16} color={C.error} />
            <Text style={styles.errorTxt}>{error}</Text>
          </View>
        )}

        <Text style={styles.label}>Photos (jusqu'à 5)</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
          {images.map((uri, i) => (
            <View key={i}>
              <Image source={{ uri }} style={styles.thumb} />
              <Pressable onPress={() => setImages((p) => p.filter((_, j) => j !== i))} style={styles.thumbDel}>
                <Ionicons name="close" size={14} color={C.white} />
              </Pressable>
            </View>
          ))}
          {images.length < 5 && (
            <TouchableOpacity onPress={pickImages} style={styles.addPhoto}>
              <Ionicons name="camera" size={26} color={C.gold} />
              <Text style={styles.addPhotoTxt}>Galerie</Text>
            </TouchableOpacity>
          )}
        </ScrollView>

        <Text style={styles.label}>Titre</Text>
        <TextInput placeholder="Ex : Sac à main cuir premium" placeholderTextColor={C.gray400} value={title} onChangeText={setTitle} style={styles.input} />
        <Text style={styles.label}>Prix (FCFA)</Text>
        <TextInput placeholder="Ex : 45000" placeholderTextColor={C.gray400} keyboardType="numeric" value={price} onChangeText={setPrice} style={styles.input} />
        <Text style={styles.label}>Catégorie</Text>
        <View style={styles.chipRow}>
          {categories.map((c) => (
            <TouchableOpacity key={c.id} onPress={() => setCategoryId(c.id)} style={[styles.chip, categoryId === c.id && styles.chipOn]}>
              <Text style={[styles.chipTxt, categoryId === c.id && styles.chipTxtOn]}>{c.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={styles.label}>Sous-catégorie</Text>
        <TextInput placeholder="Ex : Sacs à main" placeholderTextColor={C.gray400} value={subcategory} onChangeText={setSubcategory} style={styles.input} />
        <Text style={styles.label}>État</Text>
        <View style={styles.chipRow}>
          {(['neuf', 'occasion'] as const).map((c) => (
            <TouchableOpacity key={c} onPress={() => setCondition(c)} style={[styles.chip, condition === c && styles.chipOn]}>
              <Text style={[styles.chipTxt, condition === c && styles.chipTxtOn]}>{c.toUpperCase()}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={styles.label}>Localisation</Text>
        <View style={styles.chipRow}>
          {CITIES.map((ct) => (
            <TouchableOpacity key={ct} onPress={() => setLocation(ct)} style={[styles.chip, location === ct && styles.chipOn]}>
              <Text style={[styles.chipTxt, location === ct && styles.chipTxtOn]}>{ct}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={styles.label}>Description</Text>
        <TextInput
          placeholder="Décrivez votre produit en détail…"
          placeholderTextColor={C.gray400}
          value={description}
          onChangeText={setDescription}
          style={[styles.input, { height: 110, textAlignVertical: 'top' }]}
          multiline
        />
        <Text style={styles.label}>Commission guideur (FCFA, optionnel)</Text>
        <TextInput
          placeholder="Ex : 3000 — proposée aux guideurs pour chaque vente"
          placeholderTextColor={C.gray400}
          keyboardType="numeric"
          value={commission}
          onChangeText={setCommission}
          style={styles.input}
        />
        <LuxButton title="Publier l'annonce" onPress={submit} disabled={busy} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.cream },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.cream },
  loginTitle: { fontFamily: FONT.display, fontSize: 20, color: C.black },
  header: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.black, paddingBottom: 12, paddingHorizontal: 8 },
  back: { padding: 8, width: 40 },
  title: { flex: 1, textAlign: 'center', color: C.gold, fontFamily: FONT.display, fontSize: 19 },
  label: { fontFamily: FONT.semi, fontSize: 12, color: C.gray700, marginBottom: 6, marginTop: 16 },
  input: { backgroundColor: C.white, borderWidth: 1, borderColor: C.gray200, borderRadius: RADIUS.sm, paddingHorizontal: 16, paddingVertical: 13, fontSize: 15, fontFamily: FONT.regular, color: C.black },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.errorSoft, borderRadius: RADIUS.sm, padding: 10 },
  errorTxt: { color: C.error, fontFamily: FONT.medium, fontSize: 13, flex: 1 },
  thumb: { width: 90, height: 90, borderRadius: RADIUS.sm },
  thumbDel: { position: 'absolute', top: -6, right: -6, backgroundColor: C.error, borderRadius: 10, padding: 2 },
  addPhoto: { width: 90, height: 90, borderRadius: RADIUS.sm, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.gold, alignItems: 'center', justifyContent: 'center', gap: 4 },
  addPhotoTxt: { fontFamily: FONT.medium, fontSize: 10, color: C.goldDark },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderRadius: 20, borderWidth: 1, borderColor: C.gray200, backgroundColor: C.white, paddingHorizontal: 13, paddingVertical: 8 },
  chipOn: { backgroundColor: C.black, borderColor: C.black },
  chipTxt: { fontFamily: FONT.medium, fontSize: 12, color: C.gray700 },
  chipTxtOn: { color: C.gold },
});
