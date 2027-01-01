import { useMemo } from 'react';
import type { ImageStyle, TextStyle, ViewStyle } from 'react-native';

import { useAppStore } from '@/store/app-store';
import {
  type AppColors,
  type AppTypography,
  createTypography,
  getThemeColors,
} from '@/theme';

type NamedStyles<T> = { [P in keyof T]: ViewStyle | TextStyle | ImageStyle };

export function useAppTheme() {
  const { state, setThemeMode, toggleThemeMode } = useAppStore();
  const themeMode = state.themeMode ?? 'dark';
  const isDark = themeMode === 'dark';

  const colors = useMemo(() => getThemeColors(themeMode), [themeMode]);
  const typography = useMemo(() => createTypography(colors), [colors]);

  return {
    themeMode,
    isDark,
    colors,
    typography,
    setThemeMode,
    toggleThemeMode,
  };
}

export function useThemedStyles<T extends NamedStyles<T>>(
  factory: (colors: AppColors, typography: AppTypography) => T
): T {
  const { colors, typography } = useAppTheme();
  return useMemo(() => factory(colors, typography), [colors, typography, factory]);
}
