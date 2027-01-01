import { RotateCcw, Trash2, X } from 'lucide-react-native';
import React from 'react';
import { FlatList, Modal, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TactilePressable } from '@/components/tactile-pressable';
import { getCategoryMeta } from '@/constants/categories';
import { useAppStore } from '@/store/app-store';
import { type AppColors, type AppTypography, fontFamily, radius, spacing } from '@/theme';
import { useAppTheme, useThemedStyles } from '@/theme/use-app-theme';
import { formatMinorUnits } from '@/utils/money';

interface TrashBinSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function TrashBinSheet({ visible, onClose }: TrashBinSheetProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { state, restoreFromTrash, purgeFromTrash, emptyTrash } = useAppStore();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}>
      <View
        style={[
          styles.root,
          {
            paddingTop: process.env.EXPO_OS === 'ios' ? spacing.lg : insets.top + spacing.md,
            paddingBottom: insets.bottom + spacing.md,
          },
        ]}>
        <View style={styles.header}>
          <View style={styles.headerTitleWrap}>
            <View style={styles.headerTitleRow}>
              <Trash2 size={18} color={colors.danger} strokeWidth={2.2} />
              <Text style={[styles.title, { color: colors.danger }]}>Trash Bin</Text>
            </View>
            <Text style={styles.subtitle}>Kept locally for 30 days before auto-purge</Text>
          </View>
          <View style={styles.headerActions}>
            {state.trash.length > 0 && (
              <TactilePressable onPress={emptyTrash} style={styles.emptyBtn}>
                <Trash2 size={13} color={colors.danger} strokeWidth={2.2} />
                <Text style={styles.emptyBtnText}>Empty</Text>
              </TactilePressable>
            )}
            <TactilePressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
              <X size={20} color={colors.text} />
            </TactilePressable>
          </View>
        </View>

        <FlatList
          data={state.trash}
          keyExtractor={(item) => item.transaction.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>Trash is empty</Text>
              <Text style={styles.emptySub}>
                Deleted entries land here for 30 days in case you change your mind.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const tx = item.transaction;
            const cat = getCategoryMeta(tx.categoryId, state.categories);
            const amountColor =
              tx.type === 'income'
                ? colors.positive
                : tx.type === 'expense'
                ? colors.danger
                : colors.textMuted;
            return (
              <View style={styles.row}>
                <View style={styles.rowInfo}>
                  <Text style={styles.rowTitle}>{cat.label}</Text>
                  <Text style={styles.rowSub}>
                    <Text style={[styles.rowAmount, { color: amountColor }]}>
                      {formatMinorUnits(tx.amountMinor, state.currencyCode, {
                        hidden: state.hideAmounts,
                      })}
                    </Text>{' '}
                    • Deleted {new Date(item.deletedAt).toLocaleDateString()}
                  </Text>
                </View>

                <View style={styles.rowActions}>
                  <TactilePressable
                    onPress={() => restoreFromTrash(tx.id)}
                    style={styles.restoreBtn}>
                    <RotateCcw size={14} color={colors.invertedText} strokeWidth={2.4} />
                    <Text style={styles.restoreText}>Restore</Text>
                  </TactilePressable>

                  <TactilePressable
                    onPress={() => purgeFromTrash(tx.id)}
                    hitSlop={8}
                    style={styles.purgeBtn}>
                    <Trash2 size={16} color={colors.danger} />
                  </TactilePressable>
                </View>
              </View>
            );
          }}
        />
      </View>
    </Modal>
  );
}

const createStyles = (colors: AppColors, typography: AppTypography) =>
  StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.black,
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitleWrap: {
    flex: 1,
    gap: 2,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  title: {
    ...typography.h2,
  },
  subtitle: {
    ...typography.caption,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  emptyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.dangerBg,
    borderWidth: 1,
    borderColor: colors.danger,
    justifyContent: 'center',
  },
  emptyBtnText: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    color: colors.danger,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    gap: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  emptyState: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
    gap: spacing.xs,
  },
  emptyTitle: {
    ...typography.h3,
  },
  emptySub: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  rowInfo: {
    flex: 1,
    gap: 2,
  },
  rowTitle: {
    fontFamily: fontFamily.semibold,
    fontSize: 15,
    color: colors.text,
  },
  rowSub: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: colors.textMuted,
  },
  rowAmount: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  restoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
  },
  restoreText: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    color: colors.invertedText,
  },
  purgeBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.dangerBg,
    borderWidth: 1,
    borderColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
