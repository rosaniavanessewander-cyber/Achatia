import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { C, FONT, RADIUS, SHADOW } from '@/lib/theme';

interface Props {
  title: string;
  onPress: () => void | Promise<void>;
  variant?: 'gold' | 'dark' | 'outline' | 'orange';
  style?: ViewStyle;
  disabled?: boolean;
}

export function LuxButton({ title, onPress, variant = 'gold', style, disabled }: Props) {
  const [busy, setBusy] = useState(false);

  const handle = async () => {
    if (disabled || busy) return;
    setBusy(true);
    try {
      await onPress();
    } finally {
      setBusy(false);
    }
  };

  if (variant === 'outline') {
    return (
      <Pressable onPress={handle} style={[styles.outline, style, disabled && { opacity: 0.5 }]}>
        {busy ? <ActivityIndicator color={C.goldDark} /> : <Text style={styles.outlineTxt}>{title}</Text>}
      </Pressable>
    );
  }

  const colors: [string, string] =
    variant === 'gold' ? [C.goldLight, C.goldDark] : variant === 'orange' ? [C.orangeLight, C.orangeDark] : [C.blackSoft, C.black];

  return (
    <Pressable onPress={handle} style={[style, disabled && { opacity: 0.6 }]}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.grad}>
        {busy ? (
          <ActivityIndicator color={variant === 'dark' ? C.gold : C.black} />
        ) : (
          <Text style={[styles.txt, variant === 'dark' && { color: C.gold }]}>{title}</Text>
        )}
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  grad: { borderRadius: RADIUS.md, paddingVertical: 16, alignItems: 'center', justifyContent: 'center', ...SHADOW.gold },
  txt: { color: C.black, fontFamily: FONT.bold, fontSize: 15, letterSpacing: 0.8 },
  outline: { borderRadius: RADIUS.md, paddingVertical: 15, alignItems: 'center', borderWidth: 1.5, borderColor: C.goldDark, backgroundColor: C.white },
  outlineTxt: { color: C.goldDark, fontFamily: FONT.bold, fontSize: 15, letterSpacing: 0.8 },
});
