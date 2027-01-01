export type ThemeMode = 'dark' | 'light';

export interface AppColors {
  black: string;
  canvas: string;
  card: string;
  cardElevated: string;
  cardPressed: string;

  border: string;
  borderStrong: string;
  borderActive: string;

  text: string;
  textSecondary: string;
  textMuted: string;
  textSubtle: string;

  invertedBg: string;
  invertedText: string;

  positive: string;
  warning: string;
  danger: string;
  dangerBg: string;
  warningBg: string;
  positiveBg: string;
}

export const darkColors: AppColors = {
  // Core monochrome surfaces
  black: '#000000',
  canvas: '#0A0A0A',
  card: '#141414',
  cardElevated: '#1A1A1A',
  cardPressed: '#202020',

  // Borders & dividers
  border: '#262626',
  borderStrong: '#3A3A3A',
  borderActive: '#FFFFFF',

  // Text
  text: '#FFFFFF',
  textSecondary: '#B3B3B8',
  textMuted: '#8E8E93',
  textSubtle: '#5C5C63',

  // Inverted primary CTA / active pill
  invertedBg: '#FFFFFF',
  invertedText: '#000000',

  // Semantic accents
  positive: '#4ADE80',
  warning: '#FBBF24',
  danger: '#F87171',
  dangerBg: 'rgba(248, 113, 113, 0.14)',
  warningBg: 'rgba(251, 191, 36, 0.14)',
  positiveBg: 'rgba(74, 222, 128, 0.14)',
};

export const lightColors: AppColors = {
  // Clean high-contrast light surfaces
  black: '#F5F6F8',
  canvas: '#FFFFFF',
  card: '#FFFFFF',
  cardElevated: '#EEF0F4',
  cardPressed: '#E3E6EC',

  // Borders & dividers
  border: '#E2E5EB',
  borderStrong: '#CBD1DC',
  borderActive: '#0B0D12',

  // Text
  text: '#0B0D12',
  textSecondary: '#3A404D',
  textMuted: '#5C6473',
  textSubtle: '#8B93A3',

  // Inverted primary CTA / active pill
  invertedBg: '#0B0D12',
  invertedText: '#FFFFFF',

  // Semantic accents (WCAG-readable on light surfaces)
  positive: '#16A34A',
  warning: '#D97706',
  danger: '#DC2626',
  dangerBg: 'rgba(220, 38, 38, 0.10)',
  warningBg: 'rgba(217, 119, 6, 0.12)',
  positiveBg: 'rgba(22, 163, 74, 0.10)',
};

export function getThemeColors(mode: ThemeMode): AppColors {
  return mode === 'light' ? lightColors : darkColors;
}

/** Default dark palette for static imports */
export const colors = darkColors;
