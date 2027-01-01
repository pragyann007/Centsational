import { Delete } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { TactilePressable } from '@/components/tactile-pressable';
import { type AppColors, fontFamily, radius, spacing } from '@/theme';
import { useAppTheme, useThemedStyles } from '@/theme/use-app-theme';

interface NumpadProps {
  value: string;
  onChange: (next: string) => void;
  showOperators?: boolean;
  compact?: boolean;
}

const FULL_ROWS = [
  ['7', '8', '9', '+'],
  ['4', '5', '6', '-'],
  ['1', '2', '3', '*'],
  ['.', '0', 'BACK', '/'],
];

const COMPACT_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['.', '0', 'BACK'],
];

const DISPLAY_LABEL: Record<string, string> = {
  '*': '×',
  '/': '÷',
};

export function Numpad({ value, onChange, showOperators = true, compact = false }: NumpadProps) {
  const { colors } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const rows = showOperators ? FULL_ROWS : COMPACT_ROWS;

  const handleKey = (key: string) => {
    if (key === 'BACK') {
      onChange(value.slice(0, -1));
      return;
    }

    const isOp = /^[+\-*/]$/.test(key);
    if (isOp) {
      if (!value) return;
      const last = value[value.length - 1];
      if (/^[+\-*/.]$/.test(last)) {
        onChange(value.slice(0, -1) + key);
      } else {
        onChange(value + key);
      }
      return;
    }

    if (key === '.') {
      const segments = value.split(/[+\-*/]/);
      const currentSegment = segments[segments.length - 1] ?? '';
      if (currentSegment.includes('.')) return;
      onChange(currentSegment === '' ? `${value}0.` : `${value}.`);
      return;
    }

    // Prevent excessive length
    if (value.length >= 24) return;
    if (value === '0') {
      onChange(key);
      return;
    }
    onChange(value + key);
  };

  return (
    <View style={[styles.grid, compact && styles.gridCompact]}>
      {rows.map((row, rowIdx) => (
        <View key={rowIdx} style={[styles.row, compact && styles.rowCompact]}>
          {row.map((key) => {
            const isOp = /^[+\-*/]$/.test(key);
            const isBack = key === 'BACK';
            return (
              <TactilePressable
                key={key}
                haptic="selection"
                scaleTo={0.94}
                onPress={() => handleKey(key)}
                onLongPress={isBack ? () => onChange('') : undefined}
                accessibilityLabel={isBack ? 'Backspace' : `Key ${DISPLAY_LABEL[key] ?? key}`}
                style={[
                  styles.key,
                  compact && styles.keyCompact,
                  isOp && styles.keyOperator,
                ]}>
                {isBack ? (
                  <Delete size={compact ? 18 : 20} color={colors.text} strokeWidth={2} />
                ) : (
                  <Text
                    style={[
                      styles.keyText,
                      compact && styles.keyTextCompact,
                      isOp && styles.keyOperatorText,
                    ]}>
                    {DISPLAY_LABEL[key] ?? key}
                  </Text>
                )}
              </TactilePressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
  grid: {
    gap: spacing.sm,
  },
  gridCompact: {
    gap: 6,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  rowCompact: {
    gap: 6,
  },
  key: {
    flex: 1,
    minHeight: 52,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyCompact: {
    minHeight: 44,
    borderRadius: radius.sm,
  },
  keyOperator: {
    backgroundColor: colors.card,
    borderColor: colors.borderStrong,
  },
  keyText: {
    fontFamily: fontFamily.semibold,
    fontSize: 20,
    color: colors.text,
  },
  keyTextCompact: {
    fontSize: 18,
  },
  keyOperatorText: {
    fontFamily: fontFamily.bold,
    fontSize: 22,
    color: colors.text,
  },
});
