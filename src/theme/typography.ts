import type { TextStyle } from 'react-native';

import { type AppColors, darkColors } from './colors';

export const fontFamily = {
  regular: 'Poppins_400Regular',
  medium: 'Poppins_500Medium',
  semibold: 'Poppins_600SemiBold',
  bold: 'Poppins_700Bold',
  extrabold: 'Poppins_800ExtraBold',
} as const;

export function createTypography(c: AppColors) {
  return {
    hero: {
      fontFamily: fontFamily.extrabold,
      fontSize: 36,
      lineHeight: 42,
      letterSpacing: -1.2,
      color: c.text,
    },
    h1: {
      fontFamily: fontFamily.bold,
      fontSize: 28,
      lineHeight: 34,
      letterSpacing: -0.8,
      color: c.text,
    },
    h2: {
      fontFamily: fontFamily.bold,
      fontSize: 22,
      lineHeight: 28,
      letterSpacing: -0.5,
      color: c.text,
    },
    h3: {
      fontFamily: fontFamily.semibold,
      fontSize: 17,
      lineHeight: 23,
      letterSpacing: -0.3,
      color: c.text,
    },
    body: {
      fontFamily: fontFamily.regular,
      fontSize: 15,
      lineHeight: 22,
      color: c.text,
    },
    bodyMedium: {
      fontFamily: fontFamily.medium,
      fontSize: 15,
      lineHeight: 22,
      color: c.text,
    },
    bodySemibold: {
      fontFamily: fontFamily.semibold,
      fontSize: 15,
      lineHeight: 22,
      color: c.text,
    },
    caption: {
      fontFamily: fontFamily.medium,
      fontSize: 13,
      lineHeight: 18,
      color: c.textMuted,
    },
    micro: {
      fontFamily: fontFamily.semibold,
      fontSize: 11,
      lineHeight: 15,
      letterSpacing: 0.4,
      color: c.textMuted,
    },
    amountHero: {
      fontFamily: fontFamily.extrabold,
      fontSize: 38,
      lineHeight: 48,
      letterSpacing: -1.0,
      fontVariant: ['tabular-nums'],
      color: c.text,
    },
    amountLg: {
      fontFamily: fontFamily.bold,
      fontSize: 24,
      lineHeight: 32,
      letterSpacing: -0.5,
      fontVariant: ['tabular-nums'],
      color: c.text,
    },
    amountMd: {
      fontFamily: fontFamily.semibold,
      fontSize: 16,
      lineHeight: 24,
      letterSpacing: -0.2,
      fontVariant: ['tabular-nums'],
      color: c.text,
    },
    amountSm: {
      fontFamily: fontFamily.medium,
      fontSize: 13,
      lineHeight: 20,
      fontVariant: ['tabular-nums'],
      color: c.textMuted,
    },
  } satisfies Record<string, TextStyle>;
}

export type AppTypography = ReturnType<typeof createTypography>;
export const typography = createTypography(darkColors);
export type TypographyVariant = keyof typeof typography;
