import * as Haptics from 'expo-haptics';
import { AlertTriangle, Check, Edit3, Plus } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CategoryIcon } from '@/components/category-icon';
import { TactilePressable } from '@/components/tactile-pressable';
import { getCategoryMeta } from '@/constants/categories';
import { useAppStore } from '@/store/app-store';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';
import type { CategoryId } from '@/types/finance';
import { formatMinorUnits, minorToInputString, parseMajorToMinor } from '@/utils/money';

export function BudgetsScreen() {
  const insets = useSafeAreaInsets();
  const {
    state,
    monthSpentMinor,
    setMonthlyBudget,
    setCategoryBudget,
    addSavingsGoal,
    contributeSavingsGoal,
  } = useAppStore();

  const [editingMonthly, setEditingMonthly] = useState(false);
  const [monthlyInput, setMonthlyInput] = useState(
    minorToInputString(state.monthlyBudgetMinor, state.currencyCode)
  );

  const [editingCatId, setEditingCatId] = useState<CategoryId | null>(null);
  const [catInput, setCatInput] = useState('');

  const [addingGoal, setAddingGoal] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');

  const monthSpendByCat = useMemo(() => {
    const now = new Date();
    const map = new Map<CategoryId, number>();
    for (const tx of state.transactions) {
      if (tx.type !== 'expense') continue;
      const d = new Date(tx.createdAt);
      if (d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()) {
        map.set(tx.categoryId, (map.get(tx.categoryId) ?? 0) + tx.amountMinor);
      }
    }
    return map;
  }, [state.transactions]);

  const monthlyRatio =
    state.monthlyBudgetMinor > 0
      ? Math.min(1, monthSpentMinor / state.monthlyBudgetMinor)
      : 0;
  const isMonthlyOver =
    state.monthlyBudgetMinor > 0 && monthSpentMinor >= state.monthlyBudgetMinor;
  const isMonthlyNear =
    state.monthlyBudgetMinor > 0 && monthlyRatio >= 0.8 && !isMonthlyOver;

  const handleSaveMonthly = () => {
    const minor = parseMajorToMinor(monthlyInput, state.currencyCode);
    setMonthlyBudget(minor);
    setEditingMonthly(false);
  };

  const handleSaveCategory = (categoryId: CategoryId) => {
    const minor = parseMajorToMinor(catInput, state.currencyCode);
    if (minor > 0) {
      setCategoryBudget(categoryId, minor);
    }
    setEditingCatId(null);
  };

  const handleCreateGoal = () => {
    const targetMinor = parseMajorToMinor(goalTarget, state.currencyCode);
    if (!goalTitle.trim() || targetMinor <= 0) return;
    addSavingsGoal({
      title: goalTitle.trim(),
      targetMinor,
      savedMinor: 0,
    });
    setGoalTitle('');
    setGoalTarget('');
    setAddingGoal(false);
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + spacing.md, paddingBottom: spacing.xxxl },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View>
          <Text style={styles.title}>Budgets</Text>
          <Text style={styles.subtitle}>Guardrails without the guilt trip</Text>
        </View>

        {/* Monthly Limit Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardEyebrow}>MONTHLY LIMIT</Text>
            <TactilePressable
              onPress={() => {
                setMonthlyInput(
                  minorToInputString(state.monthlyBudgetMinor, state.currencyCode)
                );
                setEditingMonthly((v) => !v);
              }}
              hitSlop={10}
              style={styles.editPill}>
              <Edit3 size={13} color={colors.text} strokeWidth={2} />
              <Text style={styles.editPillText}>{editingMonthly ? 'Cancel' : 'Edit'}</Text>
            </TactilePressable>
          </View>

          {editingMonthly ? (
            <View style={styles.inlineEditRow}>
              <TextInput
                value={monthlyInput}
                onChangeText={(t) => setMonthlyInput(t.replace(/[^0-9.]/g, ''))}
                keyboardType="decimal-pad"
                placeholder="30000"
                placeholderTextColor={colors.textSubtle}
                style={styles.inlineInput}
                autoFocus
              />
              <TactilePressable onPress={handleSaveMonthly} style={styles.saveIconBtn}>
                <Check size={18} color={colors.invertedText} strokeWidth={2.5} />
              </TactilePressable>
            </View>
          ) : (
            <View style={styles.monthlyStatsRow}>
              <Text style={styles.monthlyAmount} selectable>
                {formatMinorUnits(monthSpentMinor, state.currencyCode, {
                  hidden: state.hideAmounts,
                  omitDecimalsIfZero: true,
                })}
              </Text>
              <Text style={styles.monthlyOf}>
                / {formatMinorUnits(state.monthlyBudgetMinor, state.currencyCode, {
                  hidden: state.hideAmounts,
                  omitDecimalsIfZero: true,
                })}
              </Text>
            </View>
          )}

          <View style={styles.track}>
            <View
              style={[
                styles.fill,
                { width: `${Math.round(monthlyRatio * 100)}%` },
                isMonthlyNear && { backgroundColor: colors.warning },
                isMonthlyOver && { backgroundColor: colors.danger },
              ]}
            />
          </View>

          {(isMonthlyNear || isMonthlyOver) && (
            <View
              style={[
                styles.warningBanner,
                isMonthlyOver ? styles.warningDanger : styles.warningSoft,
              ]}>
              <AlertTriangle
                size={14}
                color={isMonthlyOver ? colors.danger : colors.warning}
                strokeWidth={2.2}
              />
              <Text
                style={[
                  styles.warningText,
                  { color: isMonthlyOver ? colors.danger : colors.warning },
                ]}>
                {isMonthlyOver
                  ? '100% hit — you passed this month’s limit.'
                  : '80%+ used — ease up a bit for the rest of the month.'}
              </Text>
            </View>
          )}
        </View>

        {/* Category Limits */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionEyebrow}>CATEGORY LIMITS</Text>

          {state.categoryBudgets.map((cb) => {
            const cat = getCategoryMeta(cb.categoryId, state.categories);
            const spent = monthSpendByCat.get(cb.categoryId) ?? 0;
            const ratio = cb.limitMinor > 0 ? Math.min(1, spent / cb.limitMinor) : 0;
            const isOver = cb.limitMinor > 0 && spent >= cb.limitMinor;
            const isNear = cb.limitMinor > 0 && ratio >= 0.8 && !isOver;
            const isEditing = editingCatId === cb.categoryId;

            return (
              <View key={cb.categoryId} style={styles.catBudgetCard}>
                <View style={styles.catBudgetTop}>
                  <View style={styles.catLeft}>
                    <View style={styles.catIconBox}>
                      <CategoryIcon
                        categoryId={cb.categoryId}
                        category={cat}
                        size={16}
                        color={colors.text}
                      />
                    </View>
                    <View>
                      <Text style={styles.catTitle}>{cat.label}</Text>
                      <Text style={styles.catSub}>
                        {formatMinorUnits(spent, state.currencyCode, {
                          hidden: state.hideAmounts,
                          omitDecimalsIfZero: true,
                        })}{' '}
                        of{' '}
                        {formatMinorUnits(cb.limitMinor, state.currencyCode, {
                          hidden: state.hideAmounts,
                          omitDecimalsIfZero: true,
                        })}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.catRight}>
                    {(isOver || isNear) && (
                      <View
                        style={[
                          styles.statusTag,
                          isOver ? styles.warningDanger : styles.warningSoft,
                        ]}>
                        <Text
                          style={[
                            styles.statusTagText,
                            { color: isOver ? colors.danger : colors.warning },
                          ]}>
                          {isOver ? '100%' : '80%+'}
                        </Text>
                      </View>
                    )}

                    <TactilePressable
                      onPress={() => {
                        if (isEditing) {
                          setEditingCatId(null);
                        } else {
                          setCatInput(minorToInputString(cb.limitMinor, state.currencyCode));
                          setEditingCatId(cb.categoryId);
                        }
                      }}
                      hitSlop={8}
                      style={styles.miniEditBtn}>
                      <Edit3 size={14} color={colors.textMuted} strokeWidth={2} />
                    </TactilePressable>
                  </View>
                </View>

                {isEditing ? (
                  <View style={styles.inlineEditRow}>
                    <TextInput
                      value={catInput}
                      onChangeText={(t) => setCatInput(t.replace(/[^0-9.]/g, ''))}
                      keyboardType="decimal-pad"
                      style={styles.inlineInput}
                      autoFocus
                    />
                    <TactilePressable
                      onPress={() => handleSaveCategory(cb.categoryId)}
                      style={styles.saveIconBtn}>
                      <Check size={18} color={colors.invertedText} strokeWidth={2.5} />
                    </TactilePressable>
                  </View>
                ) : (
                  <View style={styles.track}>
                    <View
                      style={[
                        styles.fill,
                        { width: `${Math.round(ratio * 100)}%` },
                        isNear && { backgroundColor: colors.warning },
                        isOver && { backgroundColor: colors.danger },
                      ]}
                    />
                  </View>
                )}
              </View>
            );
          })}
        </View>

        {/* Savings Goals */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionEyebrow}>SAVINGS GOALS</Text>
            <TactilePressable
              onPress={() => setAddingGoal((v) => !v)}
              hitSlop={8}
              style={styles.addGoalBtn}>
              <Plus size={14} color={colors.invertedText} strokeWidth={2.5} />
              <Text style={styles.addGoalText}>{addingGoal ? 'Close' : 'New Goal'}</Text>
            </TactilePressable>
          </View>

          {addingGoal && (
            <View style={styles.card}>
              <TextInput
                value={goalTitle}
                onChangeText={setGoalTitle}
                placeholder="Goal name (e.g. New Headphones)"
                placeholderTextColor={colors.textSubtle}
                style={styles.goalInput}
              />
              <View style={styles.inlineEditRow}>
                <TextInput
                  value={goalTarget}
                  onChangeText={(t) => setGoalTarget(t.replace(/[^0-9.]/g, ''))}
                  keyboardType="decimal-pad"
                  placeholder="Target amount"
                  placeholderTextColor={colors.textSubtle}
                  style={styles.inlineInput}
                />
                <TactilePressable onPress={handleCreateGoal} style={styles.saveIconBtn}>
                  <Check size={18} color={colors.invertedText} strokeWidth={2.5} />
                </TactilePressable>
              </View>
            </View>
          )}

          {state.savingsGoals.map((goal) => {
            const pct =
              goal.targetMinor > 0
                ? Math.min(100, Math.round((goal.savedMinor / goal.targetMinor) * 100))
                : 0;
            const stepMinor = Math.max(100, Math.round(goal.targetMinor / 10));

            return (
              <View key={goal.id} style={styles.catBudgetCard}>
                <View style={styles.catBudgetTop}>
                  <View>
                    <Text style={styles.catTitle}>{goal.title}</Text>
                    <Text style={styles.catSub}>
                      {formatMinorUnits(goal.savedMinor, state.currencyCode, {
                        hidden: state.hideAmounts,
                        omitDecimalsIfZero: true,
                      })}{' '}
                      / {formatMinorUnits(goal.targetMinor, state.currencyCode, {
                        hidden: state.hideAmounts,
                        omitDecimalsIfZero: true,
                      })}
                    </Text>
                  </View>

                  <TactilePressable
                    haptic="medium"
                    onPress={() => {
                      if (process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android') {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                      }
                      contributeSavingsGoal(goal.id, stepMinor);
                    }}
                    style={styles.stashBtn}>
                    <Plus size={13} color={colors.invertedText} strokeWidth={2.5} />
                    <Text style={styles.stashBtnText}>Stash {pct}%</Text>
                  </TactilePressable>
                </View>

                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${pct}%` }]} />
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.black,
  },
  content: {
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  title: {
    ...typography.h1,
  },
  subtitle: {
    ...typography.caption,
  },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardEyebrow: {
    ...typography.micro,
    letterSpacing: 0.9,
  },
  editPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  editPillText: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    color: colors.text,
  },
  monthlyStatsRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.xs,
  },
  monthlyAmount: {
    ...typography.amountLg,
  },
  monthlyOf: {
    fontFamily: fontFamily.medium,
    fontSize: 15,
    fontVariant: ['tabular-nums'],
    color: colors.textMuted,
  },
  track: {
    height: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.black,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.text,
  },
  warningBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  warningSoft: {
    backgroundColor: colors.warningBg,
  },
  warningDanger: {
    backgroundColor: colors.dangerBg,
  },
  warningText: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: 12,
  },
  sectionBlock: {
    gap: spacing.sm,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionEyebrow: {
    ...typography.micro,
    letterSpacing: 0.9,
  },
  catBudgetCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    padding: spacing.md,
    gap: spacing.sm,
  },
  catBudgetTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  catLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  catIconBox: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catTitle: {
    fontFamily: fontFamily.semibold,
    fontSize: 15,
    color: colors.text,
  },
  catSub: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    color: colors.textMuted,
  },
  catRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  statusTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  statusTagText: {
    fontFamily: fontFamily.bold,
    fontSize: 11,
  },
  miniEditBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  inlineInput: {
    flex: 1,
    backgroundColor: colors.black,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 44,
    fontFamily: fontFamily.bold,
    fontSize: 16,
    fontVariant: ['tabular-nums'],
    color: colors.text,
  },
  goalInput: {
    backgroundColor: colors.black,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 44,
    fontFamily: fontFamily.medium,
    fontSize: 15,
    color: colors.text,
  },
  saveIconBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.invertedBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addGoalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
  },
  addGoalText: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    color: colors.invertedText,
  },
  stashBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
  },
  stashBtnText: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    color: colors.invertedText,
  },
});
