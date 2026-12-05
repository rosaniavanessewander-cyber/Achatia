export const C = {
  black: '#0A0A0A',
  blackSoft: '#141414',
  blackCard: '#1C1C1E',
  white: '#FFFFFF',
  cream: '#FAF7F2',
  orange: '#F97316',
  orangeDark: '#EA580C',
  orangeLight: '#FB923C',
  orangeSoft: '#FFF1E6',
  gold: '#D4AF37',
  goldLight: '#E9C767',
  goldDark: '#B8941F',
  gray50: '#F7F7F7',
  gray100: '#EFEFEF',
  gray200: '#E2E2E2',
  gray400: '#9CA3AF',
  gray500: '#6B7280',
  gray700: '#374151',
  success: '#16A34A',
  successSoft: '#EAF7EF',
  error: '#DC2626',
  errorSoft: '#FDEEEE',
  warning: '#D97706',
  warningSoft: '#FEF5E7',
};

export const FONT = {
  light: 'Montserrat_300Light',
  regular: 'Montserrat_400Regular',
  medium: 'Montserrat_500Medium',
  semi: 'Montserrat_600SemiBold',
  bold: 'Montserrat_700Bold',
  display: 'PlayfairDisplay_700Bold',
  displayItalic: 'PlayfairDisplay_600SemiBoldItalic',
};

export const SANS = (w: '300' | '400' | '500' | '600' | '700') =>
  ({
    '300': FONT.light,
    '400': FONT.regular,
    '500': FONT.medium,
    '600': FONT.semi,
    '700': FONT.bold,
  })[w];

export const RADIUS = { sm: 10, md: 16, lg: 24, xl: 32 };
export const SHADOW = {
  card: { shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 4 },
  gold: { shadowColor: '#D4AF37', shadowOpacity: 0.35, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
};
