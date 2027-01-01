import { Delete } from 'lucide-react-native';
import React, { useCallback, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { TactilePressable } from '@/components/tactile-pressable';
import { type AppColors, fontFamily, radius, spacing } from '@/theme';
import { useAppTheme, useThemedStyles } from '@/theme/use-app-theme';

interface NumpadProps {
  value: string;
  onChange: (next: string) => void;
  showOperators?: boolean;
  compact?: boolean;
  maxDecimals?: number;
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

const SAME_KEY_DEBOUNCE_MS = 55;

interface NumpadKeyProps {
  keyId: string;
  compact: boolean;
  isOp: boolean;
  isBack: boolean;
  iconColor: string;
  styles: ReturnType<typeof createStyles>;
  onKeyPress: (key: string) => void;
  onBackLongPress?: () => void;
}

const NumpadKey = React.memo(function NumpadKey({
  keyId,
  compact,
  isOp,
  isBack,
  iconColor,
  styles,
  onKeyPress,
  onBackLongPress,
}: NumpadKeyProps) {
  const handlePress = useCallback(() => {
    onKeyPress(keyId);
  }, [keyId, onKeyPress]);

  return (
    <TactilePressable
      haptic="selection"
      scaleTo={0.94}
      onPress={handlePress}
      onLongPress={isBack ? onBackLongPress : undefined}
      hitSlop={4}
      accessibilityLabel={isBack ? 'Backspace' : `Key ${DISPLAY_LABEL[keyId] ?? keyId}`}
      style={[
        styles.key,
        compact && styles.keyCompact,
        isOp && styles.keyOperator,
      ]}>
      {isBack ? (
        <Delete size={compact ? 18 : 20} color={iconColor} strokeWidth={2} />
      ) : (
        <Text
          style={[
            styles.keyText,
            compact && styles.keyTextCompact,
            isOp && styles.keyOperatorText,
          ]}>
          {DISPLAY_LABEL[keyId] ?? keyId}
        </Text>
      )}
    </TactilePressable>
  );
});

export const Numpad = React.memo(function Numpad({
  value,
  onChange,
  showOperators = true,
  compact = false,
  maxDecimals = 2,
}: NumpadProps) {
  const { colors } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const rows = showOperators ? FULL_ROWS : COMPACT_ROWS;

  const valueRef = useRef(value);
  valueRef.current = value;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const lastTapRef = useRef<{ key: string; ts: number }>({ key: '', ts: 0 });

  const handleClear = useCallback(() => {
    onChangeRef.current('');
  }, []);

  const handleKey = useCallback(
    (key: string) => {
      const now = Date.now();
      if (
        key !== 'BACK' &&
        lastTapRef.current.key === key &&
        now - lastTapRef.current.ts < SAME_KEY_DEBOUNCE_MS
      ) {
        return;
      }
      lastTapRef.current = { key, ts: now };

      const current = valueRef.current;

      if (key === 'BACK') {
        onChangeRef.current(current.slice(0, -1));
        return;
      }

      const isOp = /^[+\-*/]$/.test(key);
      if (isOp) {
        if (!current) return;
        const last = current[current.length - 1];
        if (/^[+\-*/.]$/.test(last)) {
          onChangeRef.current(current.slice(0, -1) + key);
        } else {
          onChangeRef.current(current + key);
        }
        return;
      }

      if (key === '.') {
        const segments = current.split(/[+\-*/]/);
        const currentSegment = segments[segments.length - 1] ?? '';
        if (currentSegment.includes('.')) return;
        onChangeRef.current(currentSegment === '' ? `${current}0.` : `${current}.`);
        return;
      }

      // Prevent excessive length
      if (current.length >= 24) return;

      const segments = current.split(/[+\-*/]/);
      const currentSegment = segments[segments.length - 1] ?? '';
      const dotIdx = currentSegment.indexOf('.');
      if (dotIdx !== -1 && currentSegment.length - dotIdx - 1 >= maxDecimals) {
        return;
      }

      if (current === '0') {
        onChangeRef.current(key);
        return;
      }
      onChangeRef.current(current + key);
    },
    [maxDecimals]
  );

  return (
    <View style={[styles.grid, compact && styles.gridCompact]}>
      {rows.map((row, rowIdx) => (
        <View key={rowIdx} style={[styles.row, compact && styles.rowCompact]}>
          {row.map((key) => {
            const isOp = /^[+\-*/]$/.test(key);
            const isBack = key === 'BACK';
            return (
              <NumpadKey
                key={key}
                keyId={key}
                compact={compact}
                isOp={isOp}
                isBack={isBack}
                iconColor={colors.text}
                styles={styles}
                onKeyPress={handleKey}
                onBackLongPress={isBack ? handleClear : undefined}
              />
            );
          })}
        </View>
      ))}
    </View>
  );
});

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
