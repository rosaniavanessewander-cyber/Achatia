import {
  Montserrat_300Light,
  Montserrat_400Regular,
  Montserrat_500Medium,
  Montserrat_600SemiBold,
  Montserrat_700Bold,
  useFonts,
} from '@expo-google-fonts/montserrat';
import { PlayfairDisplay_600SemiBoldItalic, PlayfairDisplay_700Bold } from '@expo-google-fonts/playfair-display';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { useFrameworkReady } from '@/hooks/useFrameworkReady';
import { AuthProvider } from '@/lib/auth';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  useFrameworkReady();

  const [fontsLoaded, fontError] = useFonts({
    Montserrat_300Light,
    Montserrat_400Regular,
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
    PlayfairDisplay_700Bold,
    PlayfairDisplay_600SemiBoldItalic,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <AuthProvider>
      <Stack screenOptions={{ headerShown: false, navigationBarColor: '#0A0A0A' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="connexion" />
        <Stack.Screen name="inscription" />
        <Stack.Screen name="produit/[id]" />
        <Stack.Screen name="chat/[id]" />
        <Stack.Screen name="publier" />
        <Stack.Screen name="guideur" />
        <Stack.Screen name="vendeur-dashboard" />
        <Stack.Screen name="guideur-dashboard" />
        <Stack.Screen name="admin" />
        <Stack.Screen name="portefeuille" />
        <Stack.Screen name="+not-found" />
      </Stack>
      <StatusBar style="light" />
    </AuthProvider>
  );
}
