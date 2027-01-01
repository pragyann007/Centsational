import * as Haptics from 'expo-haptics';
import { Calendar, CalendarClock, Check, Plus, Trash2, X } from 'lucide-react-native';
import React, { useState } from 'react';
import {
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DatePickerModal } from '@/components/date-picker-modal';
import { TactilePressable } from '@/components/tactile-pressable';
import { toLocalDateKey, useAppStore } from '@/store/app-store';
import { type AppColors, type AppTypography, fontFamily, radius, spacing } from '@/theme';
import { useAppTheme, useThemedStyles } from '@/theme/use-app-theme';
import type { RecurringCadence } from '@/types/finance';
import { formatMinorUnits, parseMajorToMinor } from '@/utils/money';

interface RecurringSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function RecurringSheet({ visible, onClose }: RecurringSheetProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { state, addRecurringRule, markRecurringPaid, deleteRecurringRule } = useAppStore();

  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [cadence, setCadence] = useState<RecurringCadence>('monthly');
  const [dueDate, setDueDate] = useState(toLocalDateKey());
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [formError, setFormError] = useState<{ title?: boolean; amount?: boolean } | null>(null);

  const handleAdd = () => {
    const amountMinor = parseMajorToMinor(amountStr, state.currencyCode);
    const missingTitle = !title.trim();
    const missingAmount = !amountStr.trim() || amountMinor <= 0;
    if (missingTitle || missingAmount) {
      setFormError({ title: missingTitle, amount: missingAmount });
      return;
    }
    addRecurringRule({
      title: title.trim(),
      type,
      amountMinor,
      categoryId: type === 'income' ? 'salary' : 'bills',
      walletId: state.wallets[0]?.id ?? 'wal-cash',
      cadence,
      nextDueDate: dueDate.trim() || toLocalDateKey(),
      active: true,
    });
    setTitle('');
    setAmountStr('');
    setFormError(null);
    setAdding(false);
  };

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
          <View>
            <Text style={styles.title}>Recurring &amp; Bills</Text>
            <Text style={styles.subtitle}>Rent, salaries, EMIs &amp; subscriptions</Text>
          </View>
          <View style={styles.headerActions}>
            <TactilePressable
              onPress={() => setAdding((v) => !v)}
              style={styles.addBtn}
              hitSlop={6}>
              <Plus size={14} color={colors.invertedText} strokeWidth={2.5} />
              <Text style={styles.addBtnText}>{adding ? 'Close' : 'Add Rule'}</Text>
            </TactilePressable>
            <TactilePressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
              <X size={20} color={colors.text} />
            </TactilePressable>
          </View>
        </View>

        {adding && (
          <View style={styles.card}>
            <View style={styles.chipRow}>
              {(['expense', 'income'] as const).map((t) => {
                const active = type === t;
                return (
                  <TactilePressable
                    key={t}
                    onPress={() => setType(t)}
                    style={[styles.chip, active && styles.chipActive]}>
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {t === 'expense' ? 'Bill / EMI' : 'Salary / In'}
                    </Text>
                  </TactilePressable>
                );
              })}
            </View>

            <TextInput
              value={title}
              onChangeText={(t) => {
                setTitle(t);
                if (formError?.title && t.trim()) {
                  setFormError((prev) => (prev ? { ...prev, title: false } : null));
                }
              }}
              placeholder="Title (e.g. Room Rent, Netflix, Card Bill)"
              placeholderTextColor={colors.textSubtle}
              style={[styles.input, formError?.title && styles.inputError]}
            />

            <View style={styles.chipRow}>
              {(['weekly', 'monthly', 'yearly'] as const).map((c) => {
                const active = cadence === c;
                return (
                  <TactilePressable
                    key={c}
                    onPress={() => setCadence(c)}
                    style={[styles.chip, active && styles.chipActive]}>
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{c}</Text>
                  </TactilePressable>
                );
              })}
            </View>

            <View style={styles.inlineRow}>
              <TextInput
                value={amountStr}
                onChangeText={(t) => {
                  const clean = t.replace(/[^0-9.]/g, '');
                  setAmountStr(clean);
                  if (formError?.amount && clean.trim()) {
                    setFormError((prev) => (prev ? { ...prev, amount: false } : null));
                  }
                }}
                keyboardType="decimal-pad"
                placeholder="Amount"
                placeholderTextColor={colors.textSubtle}
                style={[styles.input, styles.flex, formError?.amount && styles.inputError]}
              />
              <TactilePressable
                onPress={() => setDatePickerOpen(true)}
                style={styles.datePickerBtn}>
                <Calendar size={15} color={colors.textMuted} />
                <Text style={styles.datePickerText}>{dueDate}</Text>
              </TactilePressable>
              <TactilePressable onPress={handleAdd} style={styles.confirmBtn}>
                <Check size={18} color={colors.invertedText} strokeWidth={2.5} />
              </TactilePressable>
            </View>
            {(formError?.title || formError?.amount) && (
              <Text style={styles.errorText}>Write something before submitting.</Text>
            )}
          </View>
        )}

        <FlatList
          data={state.recurringRules}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <CalendarClock size={28} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>No scheduled bills yet</Text>
              <Text style={styles.emptySub}>
                Add rent, salaries, or subscriptions for one-tap Mark Paid reminders.
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const isIncome = item.type === 'income';
            const accentColor = isIncome ? colors.positive : colors.danger;
            const accentBg = isIncome ? colors.positiveBg : colors.dangerBg;
            return (
              <View style={[styles.ruleRow, { borderColor: accentColor, backgroundColor: accentBg }]}>
                <View style={styles.flex}>
                  <Text style={[styles.ruleTitle, { color: accentColor }]}>{item.title}</Text>
                  <Text style={styles.ruleSub}>
                    <Text style={{ color: accentColor, fontFamily: fontFamily.bold }}>
                      {formatMinorUnits(item.amountMinor, state.currencyCode, {
                        hidden: state.hideAmounts,
                        omitDecimalsIfZero: true,
                      })}
                    </Text>
                    {' '}• {item.cadence} • Next {item.nextDueDate}
                  </Text>
                </View>

                <TactilePressable
                  onPress={() => {
                    if (process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android') {
                      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
                        () => {}
                      );
                    }
                    markRecurringPaid(item.id);
                  }}
                  style={[styles.paidBtn, { backgroundColor: accentColor }]}>
                  <Check size={14} color={colors.invertedText} strokeWidth={2.5} />
                  <Text style={styles.paidBtnText}>
                    {isIncome ? 'Mark Received' : 'Mark Paid'}
                  </Text>
                </TactilePressable>

                <TactilePressable
                  onPress={() => deleteRecurringRule(item.id)}
                  hitSlop={8}
                  style={styles.delBtn}>
                  <Trash2 size={16} color={colors.textMuted} />
                </TactilePressable>
              </View>
            );
          }}
        />

        <DatePickerModal
          visible={datePickerOpen}
          value={dueDate}
          title="Next Due Date"
          onSelect={setDueDate}
          onClose={() => setDatePickerOpen(false)}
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
    gap: spacing.md,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
  },
  addBtnText: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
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
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.xl,
    padding: spacing.md,
    gap: spacing.sm,
  },
  chipRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  chip: {
    flex: 1,
    minHeight: 34,
    borderRadius: radius.pill,
    backgroundColor: colors.black,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.invertedBg,
    borderColor: colors.invertedBg,
  },
  chipText: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    color: colors.textMuted,
    textTransform: 'capitalize',
  },
  chipTextActive: {
    color: colors.invertedText,
  },
  input: {
    backgroundColor: colors.black,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 44,
    fontFamily: fontFamily.medium,
    fontSize: 14,
    color: colors.text,
  },
  datePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.black,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    minHeight: 44,
  },
  datePickerText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    color: colors.text,
  },
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  confirmBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.invertedBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    gap: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  emptyBox: {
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
  ruleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  ruleTitle: {
    fontFamily: fontFamily.semibold,
    fontSize: 15,
    color: colors.text,
  },
  ruleSub: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    color: colors.textMuted,
  },
  paidBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
  },
  paidBtnText: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    color: colors.invertedText,
  },
  delBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputError: {
    borderColor: colors.danger,
  },
  errorText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.danger,
  },
});
