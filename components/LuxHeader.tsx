import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, FONT } from '@/lib/theme';

export function LuxHeader({ title, showBack = true }: { title: string; showBack?: boolean }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.wrap, { paddingTop: insets.top + 8 }]}>
      {showBack && (
        <TouchableOpacity onPress={() => router.back()} style={styles.back}>
          <Ionicons name="chevron-back" size={24} color={C.gold} />
        </TouchableOpacity>
      )}
      <Text style={[styles.title, !showBack && { textAlign: 'center' }]}>{title}</Text>
      <View style={styles.side} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 10, backgroundColor: C.black },
  back: { width: 40, alignItems: 'flex-start' },
  title: { flex: 1, color: C.gold, fontSize: 20, fontFamily: FONT.display, textAlign: 'left' },
  side: { width: 40 },
});
