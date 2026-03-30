import { MD3LightTheme, MD3DarkTheme } from 'react-native-paper';
import { TextStyle, ViewStyle } from 'react-native';

// ---------------------------------------------------------------------------
// Font families
// ---------------------------------------------------------------------------

export const fonts = {
  headline: 'Manrope_700Bold',
  headlineExtraBold: 'Manrope_800ExtraBold',
  headlineSemiBold: 'Manrope_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
  label: 'Inter_500Medium',
  labelBold: 'Inter_600SemiBold',
};

// ---------------------------------------------------------------------------
// Color scheme type
// ---------------------------------------------------------------------------

export interface ColorScheme {
  primary: string;
  primaryLight: string;
  primaryDark: string;
  primaryContainer: string;
  secondary: string;
  secondaryLight: string;
  secondaryContainer: string;
  tertiary: string;
  tertiaryContainer: string;
  accent: string;
  accentLight: string;
  background: string;
  surface: string;
  surfaceVariant: string;
  surfaceContainer: string;
  surfaceContainerLow: string;
  surfaceContainerHigh: string;
  error: string;
  success: string;
  text: string;
  textSecondary: string;
  border: string;
  outline: string;
  outlineVariant: string;
  calendar: {
    workout: string;
    freestyle: string;
    inactive: string;
    streak: string;
  };
}

// ---------------------------------------------------------------------------
// Light palette — Vitality Flow Design System
// ---------------------------------------------------------------------------

export const lightColors: ColorScheme = {
  primary: '#00475E',
  primaryLight: '#1A5F7A',
  primaryDark: '#003347',
  primaryContainer: '#1A5F7A',
  secondary: '#286B33',
  secondaryLight: '#90D792',
  secondaryContainer: '#ABF4AC',
  tertiary: '#772507',
  tertiaryContainer: '#973B1D',
  accent: '#F59E0B',
  accentLight: '#FBBF24',
  background: '#F7F9FB',
  surface: '#FFFFFF',
  surfaceVariant: '#E0E3E5',
  surfaceContainer: '#ECEEF0',
  surfaceContainerLow: '#F2F4F6',
  surfaceContainerHigh: '#E6E8EA',
  error: '#BA1A1A',
  success: '#286B33',
  text: '#191C1E',
  textSecondary: '#40484D',
  border: '#C0C8CD',
  outline: '#70787D',
  outlineVariant: '#C0C8CD',
  calendar: {
    workout: '#00475E',
    freestyle: '#286B33',
    inactive: '#C0C8CD',
    streak: '#772507',
  },
};

// ---------------------------------------------------------------------------
// Dark palette — Vitality Flow Design System
// ---------------------------------------------------------------------------

export const darkColors: ColorScheme = {
  primary: '#92CFEE',
  primaryLight: '#9BD7F7',
  primaryDark: '#236580',
  primaryContainer: '#004D66',
  secondary: '#90D792',
  secondaryLight: '#ABF4AC',
  secondaryContainer: '#07521D',
  tertiary: '#FFB59E',
  tertiaryContainer: '#7F2A0D',
  accent: '#FBBF24',
  accentLight: '#FDE68A',
  background: '#191C1E',
  surface: '#2D3133',
  surfaceVariant: '#40484D',
  surfaceContainer: '#2D3133',
  surfaceContainerLow: '#252829',
  surfaceContainerHigh: '#363A3C',
  error: '#FFB4AB',
  success: '#90D792',
  text: '#E0E3E5',
  textSecondary: '#C0C8CD',
  border: '#40484D',
  outline: '#8A9297',
  outlineVariant: '#40484D',
  calendar: {
    workout: '#92CFEE',
    freestyle: '#90D792',
    inactive: '#40484D',
    streak: '#FFB59E',
  },
};

// Backward-compatible default export (light)
export const colors = lightColors;

// ---------------------------------------------------------------------------
// Shadows — editorial ambient shadows
// ---------------------------------------------------------------------------

export const shadows: Record<'sm' | 'md' | 'lg', ViewStyle> = {
  sm: {
    elevation: 2,
    shadowColor: '#00475E',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
  },
  md: {
    elevation: 4,
    shadowColor: '#00475E',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
  },
  lg: {
    elevation: 8,
    shadowColor: '#00475E',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 32,
  },
};

// ---------------------------------------------------------------------------
// Border radius
// ---------------------------------------------------------------------------

export const borderRadius = {
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  full: 9999,
};

// ---------------------------------------------------------------------------
// Paper themes
// ---------------------------------------------------------------------------

function buildPaperTheme(c: ColorScheme, isDark: boolean) {
  const base = isDark ? MD3DarkTheme : MD3LightTheme;
  return {
    ...base,
    roundness: 16,
    colors: {
      ...base.colors,
      primary: c.primary,
      secondary: c.secondary,
      background: c.background,
      surface: c.surface,
      surfaceVariant: c.surfaceVariant,
      error: c.error,
      onPrimary: isDark ? '#001E2B' : '#FFFFFF',
      onSecondary: isDark ? '#002107' : '#FFFFFF',
      onBackground: c.text,
      onSurface: c.text,
      onError: '#FFFFFF',
      outline: c.outline,
      tertiary: c.tertiary,
    },
  };
}

export const lightTheme = buildPaperTheme(lightColors, false);
export const darkTheme = buildPaperTheme(darkColors, true);

// Backward-compatible default
export const theme = lightTheme;
