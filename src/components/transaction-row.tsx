import * as Haptics from 'expo-haptics';
import { Copy, Trash2 } from 'lucide-react-native';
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
import { getCategoryMeta, REACTIONS } from '@/constants/categories';
import { type AppColors, fontFamily, radius, spacing } from '@/theme';
import { useAppTheme, useThemedStyles } from '@/theme/use-app-theme';
import type { CategoryMeta, CurrencyCode, Transaction } from '@/types/finance';
import { formatMinorUnits } from '@/utils/money';

interface TransactionRowProps {
  transaction: Transaction;
  currencyCode: CurrencyCode;
  walletName: string;
  destWalletName?: string;
  categories?: CategoryMeta[];
  hideAmounts: boolean;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
}

const SWIPE_THRESHOLD = 84;

function TransactionRowComponent({
  transaction,
  currencyCode,
  walletName,
  destWalletName,
  categories,
  hideAmounts,
  onEdit,
  onDelete,
  onDuplicate,
}: TransactionRowProps) {
  const { colors } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const translateX = useSharedValue(0);
  const cat = getCategoryMeta(transaction.categoryId, categories);
  const isTransfer = transaction.type === 'transfer';
  const isIncome = transaction.type === 'income';

  const triggerDelete = () => {
    if (process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
    onDelete(transaction.id);
  };

  const triggerDuplicate = () => {
    if (process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    onDuplicate(transaction.id);
  };

  const pan = Gesture.Pan()
    .activeOffsetX([-14, 14])
    .failOffsetY([-10, 10])
    .onUpdate((e) => {
      if (e.translationX < 0) {
        translateX.set(Math.max(e.translationX, -120));
      } else {
        translateX.set(Math.min(e.translationX, 120));
      }
    })
    .onEnd((e) => {
      if (e.translationX < -SWIPE_THRESHOLD || e.velocityX < -650) {
        translateX.set(withTiming(-120, { duration: 150 }));
        scheduleOnRN(triggerDelete);
      } else if (e.translationX > SWIPE_THRESHOLD || e.velocityX > 650) {
        translateX.set(withSpring(0, { duration: 280, dampingRatio: 0.78 }));
        scheduleOnRN(triggerDuplicate);
      } else {
        translateX.set(withSpring(0, { duration: 300, dampingRatio: 0.9 }));
      }
    });

  const rowAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.get() }],
  }));

  const amountFormatted = isTransfer
    ? formatMinorUnits(transaction.amountMinor, currencyCode, { hidden: hideAmounts })
    : formatMinorUnits(
        isIncome ? transaction.amountMinor : -transaction.amountMinor,
        currencyCode,
        { showSign: true, hidden: hideAmounts }
      );

  const titleText = isTransfer
    ? `${walletName} → ${destWalletName ?? 'Wallet'}`
    : cat.label;

  const reactionEmoji = transaction.reaction
    ? REACTIONS.find((r) => r.id === transaction.reaction)?.emoji
    : undefined;

  const subtitleParts: string[] = [];
  if (transaction.note) {
    subtitleParts.push(transaction.note);
  } else if (!isTransfer) {
    subtitleParts.push(walletName);
  }
  if (transaction.tags && transaction.tags.length > 0) {
    subtitleParts.push(`#${transaction.tags[0]}`);
  } else if (transaction.splits && transaction.splits.length > 0) {
    subtitleParts.push(`Split ×${transaction.splits.length}`);
  } else if (transaction.isPending) {
    subtitleParts.push('Pending');
  }

  return (
    <View style={styles.wrapper}>
      <View style={styles.duplicateBackdrop}>
        <Copy size={17} color={colors.invertedText} strokeWidth={2.2} />
        <Text style={styles.duplicateLabel}>Duplicate</Text>
      </View>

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
              <CategoryIcon
                categoryId={transaction.categoryId}
                category={cat}
                size={18}
                color={colors.text}
                isTransfer={isTransfer}
              />
            </View>

            <View style={styles.middle}>
              <Text style={styles.title} numberOfLines={1}>
                {titleText}
              </Text>
              {subtitleParts.length > 0 && (
                <Text style={styles.subtitle} numberOfLines={1}>
                  {subtitleParts.join(' • ')}
                </Text>
              )}
            </View>

            <View style={styles.rightCol}>
              <Text
                selectable
                style={[
                  styles.amount,
                  isIncome && styles.amountIncome,
                  isTransfer && styles.amountTransfer,
                ]}>
                {amountFormatted}
              </Text>
              {reactionEmoji && <Text style={styles.reaction}>{reactionEmoji}</Text>}
            </View>
          </TactilePressable>
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

export const TransactionRow = memo(TransactionRowComponent);

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
  wrapper: {
    position: 'relative',
    overflow: 'hidden',
    borderRadius: radius.md,
    borderCurve: 'continuous',
  },
  duplicateBackdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.invertedBg,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    paddingLeft: spacing.lg,
    gap: 6,
  },
  duplicateLabel: {
    fontFamily: fontFamily.bold,
    fontSize: 13,
    color: colors.invertedText,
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
  rightCol: {
    alignItems: 'flex-end',
    gap: 2,
  },
  amount: {
    fontFamily: fontFamily.bold,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
    color: colors.danger,
  },
  amountIncome: {
    color: colors.positive,
  },
  amountTransfer: {
    color: colors.textSecondary,
  },
  reaction: {
    fontSize: 12,
  },
});
