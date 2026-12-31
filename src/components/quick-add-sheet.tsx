import * as Haptics from 'expo-haptics';
import { X } from 'lucide-react-native';
import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CategoryIcon } from '@/components/category-icon';
import { Numpad } from '@/components/numpad';
import { TactilePressable } from '@/components/tactile-pressable';
import { CATEGORIES } from '@/constants/categories';
import { useAppStore } from '@/store/app-store';
import { colors, fontFamily, radius, spacing } from '@/theme';
import type { CategoryId, Transaction, TransactionType } from '@/types/finance';
import {
  evaluateCalculatorExpression,
  formatMinorUnits,
  getCurrencyMeta,
  minorToInputString,
} from '@/utils/money';

export interface QuickAddPreset {
  editingTransaction?: Transaction;
  type?: TransactionType;
  categoryId?: CategoryId;
  amountMinor?: number;
  note?: string;
}

interface QuickAddContextValue {
  openQuickAdd: (preset?: QuickAddPreset) => void;
  closeQuickAdd: () => void;
}

const QuickAddContext = createContext<QuickAddContextValue | null>(null);

export function useQuickAdd() {
  const ctx = useContext(QuickAddContext);
  if (!ctx) throw new Error('useQuickAdd must be used inside QuickAddProvider');
  return ctx;
}

export function QuickAddProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const { state, addTransaction, updateTransaction } = useAppStore();

  const [visible, setVisible] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | undefined>(undefined);
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [categoryId, setCategoryId] = useState<CategoryId>('coffee');
  const [walletId, setWalletId] = useState<string>('');
  const [expression, setExpression] = useState<string>('');
  const [note, setNote] = useState<string>('');

  const openQuickAdd = useCallback(
    (preset?: QuickAddPreset) => {
      const defaultWallet = state.wallets[0]?.id ?? '';
      if (preset?.editingTransaction) {
        const tx = preset.editingTransaction;
        setEditingTx(tx);
        setTxType(tx.type);
        setCategoryId(tx.categoryId);
        setWalletId(tx.walletId || defaultWallet);
        setExpression(minorToInputString(tx.amountMinor, state.currencyCode));
        setNote(tx.note);
      } else {
        setEditingTx(undefined);
        setTxType(preset?.type ?? 'expense');
        setCategoryId(preset?.categoryId ?? 'coffee');
        setWalletId(defaultWallet);
        setExpression(
          preset?.amountMinor
            ? minorToInputString(preset.amountMinor, state.currencyCode)
            : ''
        );
        setNote(preset?.note ?? '');
      }
      setVisible(true);
    },
    [state.currencyCode, state.wallets]
  );

  const closeQuickAdd = useCallback(() => {
    setVisible(false);
  }, []);

  const evalResult = useMemo(
    () => evaluateCalculatorExpression(expression, state.currencyCode),
    [expression, state.currencyCode]
  );

  const currencyMeta = getCurrencyMeta(state.currencyCode);

  const availableCategories = useMemo(
    () => CATEGORIES.filter((c) => c.type === 'both' || c.type === txType),
    [txType]
  );

  const handleSave = () => {
    if (!evalResult.isValid || evalResult.totalMinor <= 0) return;
    const targetWalletId = walletId || state.wallets[0]?.id || 'wal-cash';

    if (process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }

    if (editingTx) {
      updateTransaction({
        ...editingTx,
        type: txType,
        amountMinor: evalResult.totalMinor,
        categoryId,
        walletId: targetWalletId,
        note: note.trim(),
      });
    } else {
      addTransaction({
        type: txType,
        amountMinor: evalResult.totalMinor,
        categoryId,
        walletId: targetWalletId,
        note: note.trim(),
      });
    }
    setVisible(false);
  };

  const contextValue = useMemo(
    () => ({ openQuickAdd, closeQuickAdd }),
    [openQuickAdd, closeQuickAdd]
  );

  return (
    <QuickAddContext value={contextValue}>
      {children}
      <Modal
        visible={visible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeQuickAdd}>
        <View
          style={[
            styles.sheetRoot,
            {
              paddingTop: process.env.EXPO_OS === 'ios' ? spacing.lg : insets.top + spacing.md,
              paddingBottom: insets.bottom + spacing.md,
            },
          ]}>
          {/* Header */}
          <View style={styles.sheetHeader}>
            <View style={styles.typeToggle}>
              {(['expense', 'income'] as const).map((t) => {
                const active = txType === t;
                return (
                  <TactilePressable
                    key={t}
                    haptic="selection"
                    onPress={() => {
                      setTxType(t);
                      if (t === 'income' && categoryId === 'coffee') {
                        setCategoryId('salary');
                      } else if (t === 'expense' && (categoryId === 'salary' || categoryId === 'freelance')) {
                        setCategoryId('coffee');
                      }
                    }}
                    style={[styles.typeBtn, active && styles.typeBtnActive]}>
                    <Text style={[styles.typeBtnText, active && styles.typeBtnTextActive]}>
                      {t === 'expense' ? 'Spend' : 'Income'}
                    </Text>
                  </TactilePressable>
                );
              })}
            </View>

            <TactilePressable
              onPress={closeQuickAdd}
              hitSlop={10}
              accessibilityLabel="Close quick add"
              style={styles.closeBtn}>
              <X size={20} color={colors.text} strokeWidth={2.2} />
            </TactilePressable>
          </View>

          {/* Amount + Calculator Display */}
          <View style={styles.displayBox}>
            <Text style={styles.expressionText} numberOfLines={1} adjustsFontSizeToFit>
              {expression ? `${currencyMeta.symbol} ${expression}` : `${currencyMeta.symbol} 0`}
            </Text>
            {evalResult.hasOperator && (
              <Text style={styles.evaluatedText}>
                = {formatMinorUnits(evalResult.totalMinor, state.currencyCode)}
              </Text>
            )}
          </View>

          {/* Category Strip */}
          <View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.chipStrip}>
              {availableCategories.map((cat) => {
                const selected = categoryId === cat.id;
                return (
                  <TactilePressable
                    key={cat.id}
                    haptic="selection"
                    onPress={() => setCategoryId(cat.id)}
                    style={[styles.catChip, selected && styles.catChipActive]}>
                    <CategoryIcon
                      categoryId={cat.id}
                      size={15}
                      color={selected ? colors.invertedText : colors.text}
                    />
                    <Text style={[styles.catLabel, selected && styles.catLabelActive]}>
                      {cat.label}
                    </Text>
                  </TactilePressable>
                );
              })}
            </ScrollView>
          </View>

          {/* Wallet Strip + Note */}
          <View style={styles.metaRow}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.walletStrip}>
              {state.wallets.map((w) => {
                const selected = (walletId || state.wallets[0]?.id) === w.id;
                return (
                  <TactilePressable
                    key={w.id}
                    haptic="selection"
                    onPress={() => setWalletId(w.id)}
                    style={[styles.walletPill, selected && styles.walletPillActive]}>
                    <Text
                      style={[
                        styles.walletPillText,
                        selected && styles.walletPillTextActive,
                      ]}>
                      {w.name}
                    </Text>
                  </TactilePressable>
                );
              })}
            </ScrollView>
          </View>

          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Add a quick note (optional)..."
            placeholderTextColor={colors.textSubtle}
            style={styles.noteInput}
            returnKeyType="done"
          />

          {/* Calculator Numpad */}
          <View style={styles.numpadSection}>
            <Numpad value={expression} onChange={setExpression} showOperators />
          </View>

          {/* Save CTA */}
          <TactilePressable
            onPress={handleSave}
            disabled={!evalResult.isValid}
            haptic="medium"
            style={[styles.saveCta, !evalResult.isValid && styles.saveCtaDisabled]}>
            <Text style={styles.saveCtaText}>
              {editingTx ? 'Update Entry' : 'Save Entry'}
            </Text>
          </TactilePressable>
        </View>
      </Modal>
    </QuickAddContext>
  );
}

const styles = StyleSheet.create({
  sheetRoot: {
    flex: 1,
    backgroundColor: colors.black,
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  typeToggle: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    padding: 4,
    gap: 4,
  },
  typeBtn: {
    minHeight: 38,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeBtnActive: {
    backgroundColor: colors.invertedBg,
  },
  typeBtnText: {
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    color: colors.textMuted,
  },
  typeBtnTextActive: {
    color: colors.invertedText,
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
  displayBox: {
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'flex-end',
    justifyContent: 'center',
    minHeight: 84,
  },
  expressionText: {
    fontFamily: fontFamily.extrabold,
    fontSize: 34,
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
    color: colors.text,
  },
  evaluatedText: {
    fontFamily: fontFamily.semibold,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
    color: colors.textMuted,
    marginTop: 2,
  },
  chipStrip: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  catChipActive: {
    backgroundColor: colors.invertedBg,
    borderColor: colors.invertedBg,
  },
  catLabel: {
    fontFamily: fontFamily.semibold,
    fontSize: 13,
    color: colors.text,
  },
  catLabelActive: {
    color: colors.invertedText,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  walletStrip: {
    gap: spacing.xs,
  },
  walletPill: {
    minHeight: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  walletPillActive: {
    borderColor: colors.text,
    backgroundColor: colors.cardElevated,
  },
  walletPillText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.textMuted,
  },
  walletPillTextActive: {
    color: colors.text,
    fontFamily: fontFamily.semibold,
  },
  noteInput: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    paddingHorizontal: spacing.md,
    minHeight: 44,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    color: colors.text,
  },
  numpadSection: {
    marginTop: 'auto',
  },
  saveCta: {
    minHeight: 54,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveCtaDisabled: {
    opacity: 0.35,
  },
  saveCtaText: {
    fontFamily: fontFamily.bold,
    fontSize: 16,
    color: colors.invertedText,
  },
});
