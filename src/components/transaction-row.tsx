import * as Haptics from 'expo-haptics';
import { Trash2 } from 'lucide-react-native';
import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { CategoryIcon } from '@/components/category-icon';
import { TactilePressable } from '@/components/tactile-pressable';
import { getCategoryMeta } from '@/constants/categories';
import { colors, fontFamily, radius, spacing } from '@/theme';
import type { CurrencyCode, Transaction } from '@/types/finance';
import { formatMinorUnits } from '@/utils/money';

interface TransactionRowProps {
  transaction: Transaction;
  currencyCode: CurrencyCode;
  walletName: string;
  hideAmounts: boolean;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
}

const SWIPE_THRESHOLD = -84;

function TransactionRowComponent({
  transaction,
  currencyCode,
  walletName,
  hideAmounts,
  onEdit,
  onDelete,
}: TransactionRowProps) {
  const translateX = useSharedValue(0);
  const cat = getCategoryMeta(transaction.categoryId);

  const triggerDelete = () => {
    if (process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
    onDelete(transaction.id);
  };

  const pan = Gesture.Pan()
    .activeOffsetX([-14, 14])
    .failOffsetY([-10, 10])
    .onUpdate((e) => {
      if (e.translationX < 0) {
        translateX.set(Math.max(e.translationX, -120));
      } else {
        translateX.set(0);
      }
    })
    .onEnd((e) => {
      if (e.translationX < SWIPE_THRESHOLD || e.velocityX < -650) {
        translateX.set(withTiming(-120, { duration: 150 }));
        scheduleOnRN(triggerDelete);
      } else {
        translateX.set(withSpring(0, { duration: 300, dampingRatio: 0.9 }));
      }
    });

  const rowAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.get() }],
  }));

  const isIncome = transaction.type === 'income';
  const amountFormatted = formatMinorUnits(
    isIncome ? transaction.amountMinor : -transaction.amountMinor,
    currencyCode,
    { showSign: true, hidden: hideAmounts }
  );

  return (
    <View style={styles.wrapper}>
      <View style={styles.deleteBackdrop}>
        <Trash2 size={18} color={colors.danger} strokeWidth={2.2} />
        <Text style={styles.deleteLabel}>Delete</Text>
      </View>

      <GestureDetector gesture={pan}>
        <Animated.View style={rowAnimatedStyle}>
          <TactilePressable
            onPress={() => onEdit(transaction)}
            haptic="light"
            scaleTo={0.99}
            style={styles.row}>
            <View style={styles.iconBox}>
              <CategoryIcon categoryId={transaction.categoryId} size={18} color={colors.text} />
            </View>

            <View style={styles.middle}>
              <Text style={styles.title} numberOfLines={1}>
                {cat.label}
              </Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {transaction.note ? `${transaction.note} • ${walletName}` : walletName}
              </Text>
            </View>

            <Text
              selectable
              style={[styles.amount, isIncome && styles.amountIncome]}>
              {amountFormatted}
            </Text>
          </TactilePressable>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

export const TransactionRow = memo(TransactionRowComponent);

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  deleteBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.dangerBg,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingRight: spacing.lg,
    gap: 6,
  },
  deleteLabel: {
    fontFamily: fontFamily.semibold,
    fontSize: 13,
    color: colors.danger,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    minHeight: 62,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.sm,
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  middle: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: fontFamily.semibold,
    fontSize: 15,
    color: colors.text,
  },
  subtitle: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: colors.textMuted,
  },
  amount: {
    fontFamily: fontFamily.bold,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
    color: colors.text,
  },
  amountIncome: {
    color: colors.positive,
  },
});
