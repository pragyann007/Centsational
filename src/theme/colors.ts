export const colors = {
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

  // Semantic accents (used sparingly — never neon)
  positive: '#4ADE80',
  warning: '#FBBF24',
  danger: '#F87171',
  dangerBg: 'rgba(248, 113, 113, 0.14)',
  warningBg: 'rgba(251, 191, 36, 0.14)',
  positiveBg: 'rgba(74, 222, 128, 0.14)',
} as const;

export type AppColors = typeof colors;
