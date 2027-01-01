import * as Haptics from 'expo-haptics';
import { AlertTriangle, Check, Edit3, Plus, Sparkles, Trash2 } from 'lucide-react-native';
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
import { HelpTooltipButton } from '@/components/help-tooltip';
import { TactilePressable } from '@/components/tactile-pressable';
import { getCategoryMeta } from '@/constants/categories';
import { useAppStore } from '@/store/app-store';
import { type AppColors, type AppTypography, fontFamily, radius, spacing } from '@/theme';
import { useAppTheme, useThemedStyles } from '@/theme/use-app-theme';
import type { BudgetPeriod, CategoryId } from '@/types/finance';
import { formatMinorUnits, minorToInputString, parseMajorToMinor } from '@/utils/money';

function isWithinBudgetPeriod(isoDate: string, period: BudgetPeriod): boolean {
  const d = new Date(isoDate);
  const now = new Date();
  if (period === 'annual') {
    return d.getFullYear() === now.getFullYear();
  }
  if (period === 'weekly') {
    const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());
    return d.getTime() >= startOfWeek.getTime();
  }
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
}

export function BudgetsScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const {
    state,
    monthSpentMinor,
    setMonthlyBudget,
    setCategoryBudget,
    deleteCategoryBudget,
    addSavingsGoal,
    contributeSavingsGoal,
  } = useAppStore();

  const [editingMonthly, setEditingMonthly] = useState(false);
  const [monthlyInput, setMonthlyInput] = useState(
    minorToInputString(state.monthlyBudgetMinor, state.currencyCode)
  );
  const [monthlyError, setMonthlyError] = useState(false);

  const [editingCatId, setEditingCatId] = useState<CategoryId | null>(null);
  const [catInput, setCatInput] = useState('');
  const [catPeriod, setCatPeriod] = useState<BudgetPeriod>('monthly');
  const [catEditError, setCatEditError] = useState(false);

  const [addingCatLimit, setAddingCatLimit] = useState(false);
  const [newLimitCatId, setNewLimitCatId] = useState<CategoryId>('groceries');
  const [newLimitAmount, setNewLimitAmount] = useState('');
  const [newLimitPeriod, setNewLimitPeriod] = useState<BudgetPeriod>('monthly');
  const [newLimitError, setNewLimitError] = useState(false);

  const [addingGoal, setAddingGoal] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalDate, setGoalDate] = useState('');
  const [goalError, setGoalError] = useState<{ title?: boolean; target?: boolean } | null>(null);
  const [contributingGoalId, setContributingGoalId] = useState<string | null>(null);
  const [goalContributeAmount, setGoalContributeAmount] = useState('');
  const [goalContributeError, setGoalContributeError] = useState(false);
  const [milestoneBanner, setMilestoneBanner] = useState<string | null>(null);

  const spendByCatAndPeriod = useMemo(() => {
    const getSpend = (categoryId: CategoryId, period: BudgetPeriod): number => {
      let sum = 0;
      for (const tx of state.transactions) {
        if (tx.type !== 'expense') continue;
        if (!isWithinBudgetPeriod(tx.createdAt, period)) continue;
        if (tx.splits && tx.splits.length > 0) {
          let splitSum = 0;
          for (const sp of tx.splits) {
            if (sp.categoryId === categoryId) sum += sp.amountMinor;
            splitSum += sp.amountMinor;
          }
          const remainder = Math.max(0, tx.amountMinor - splitSum);
          if (tx.categoryId === categoryId) sum += remainder;
        } else if (tx.categoryId === categoryId) {
          sum += tx.amountMinor;
        }
      }
      return sum;
    };
    return getSpend;
  }, [state.transactions]);

  const monthlyRatio =
    state.monthlyBudgetMinor > 0
      ? Math.min(1, monthSpentMinor / state.monthlyBudgetMinor)
      : 0;
  const monthlyPct =
    state.monthlyBudgetMinor > 0
      ? Math.round((monthSpentMinor / state.monthlyBudgetMinor) * 100)
      : 0;
  const isMonthlyOver =
    state.monthlyBudgetMinor > 0 && monthSpentMinor >= state.monthlyBudgetMinor;
  const isMonthlyNear =
    state.monthlyBudgetMinor > 0 && monthlyRatio >= 0.8 && !isMonthlyOver;
  const isMonthlyWarn =
    state.monthlyBudgetMinor > 0 && monthlyRatio >= 0.6 && monthlyRatio < 0.8;
  const monthlyBarColor =
    isMonthlyOver || isMonthlyNear
      ? colors.danger
      : isMonthlyWarn
      ? colors.warning
      : colors.positive;

  const availableCategoriesForLimit = useMemo(() => {
    const used = new Set(state.categoryBudgets.map((b) => b.categoryId));
    return state.categories.filter(
      (c) => (c.type === 'expense' || c.type === 'both') && !used.has(c.id)
    );
  }, [state.categories, state.categoryBudgets]);

  const handleSaveMonthly = () => {
    const minor = parseMajorToMinor(monthlyInput, state.currencyCode);
    if (!monthlyInput.trim() || minor <= 0) {
      setMonthlyError(true);
      return;
    }
    setMonthlyBudget(minor);
    setMonthlyError(false);
    setEditingMonthly(false);
  };

  const handleSaveCategory = (categoryId: CategoryId) => {
    const minor = parseMajorToMinor(catInput, state.currencyCode);
    if (!catInput.trim() || minor <= 0) {
      setCatEditError(true);
      return;
    }
    const existing = state.categoryBudgets.find((b) => b.categoryId === categoryId);
    setCategoryBudget({
      categoryId,
      limitMinor: minor,
      period: catPeriod,
      rolloverEnabled: existing?.rolloverEnabled ?? false,
    });
    setCatEditError(false);
    setEditingCatId(null);
  };

  const handleAddCategoryLimit = () => {
    const minor = parseMajorToMinor(newLimitAmount, state.currencyCode);
    if (!newLimitAmount.trim() || minor <= 0 || !newLimitCatId) {
      setNewLimitError(true);
      return;
    }
    setCategoryBudget({
      categoryId: newLimitCatId,
      limitMinor: minor,
      period: newLimitPeriod,
      rolloverEnabled: false,
    });
    setNewLimitAmount('');
    setNewLimitError(false);
    setAddingCatLimit(false);
  };

  const handleCreateGoal = () => {
    const targetMinor = parseMajorToMinor(goalTarget, state.currencyCode);
    const missingTitle = !goalTitle.trim();
    const missingTarget = !goalTarget.trim() || targetMinor <= 0;
    if (missingTitle || missingTarget) {
      setGoalError({ title: missingTitle, target: missingTarget });
      return;
    }
    addSavingsGoal({
      title: goalTitle.trim(),
      targetMinor,
      savedMinor: 0,
      targetDate: goalDate.trim() || undefined,
    });
    setGoalTitle('');
    setGoalTarget('');
    setGoalDate('');
    setGoalError(null);
    setAddingGoal(false);
  };

  const showMilestone = (message: string) => {
    setMilestoneBanner(message);
    setTimeout(() => setMilestoneBanner(null), 2600);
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

        {milestoneBanner && (
          <View style={styles.milestoneCard}>
            <Sparkles size={16} color={colors.invertedText} strokeWidth={2.2} />
            <Text style={styles.milestoneText}>{milestoneBanner}</Text>
          </View>
        )}

        {/* Monthly Limit Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardEyebrow}>MONTHLY LIMIT</Text>
            <View style={styles.headerPills}>
              <View style={styles.rolloverGroup}>
                <TactilePressable
                  onPress={() =>
                    setMonthlyBudget(state.monthlyBudgetMinor, !state.monthlyRolloverEnabled)
                  }
                  style={[
                    styles.rolloverPill,
                    state.monthlyRolloverEnabled && styles.rolloverPillActive,
                  ]}>
                  <Text
                    style={[
                      styles.rolloverText,
                      state.monthlyRolloverEnabled && styles.rolloverTextActive,
                    ]}>
                    Rollover {state.monthlyRolloverEnabled ? 'On' : 'Off'}
                  </Text>
                </TactilePressable>
                <HelpTooltipButton
                  title="Monthly Rollover"
                  body="When Rollover is On, any unspent monthly budget carries into next month. When Off, your monthly budget resets fresh each month."
                  accessibilityLabel="Explain Rollover On/Off"
                  size={13}
                />
              </View>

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
          </View>

          {editingMonthly ? (
            <View style={styles.editFieldWrap}>
              <View style={styles.inlineEditRow}>
                <TextInput
                  value={monthlyInput}
                  onChangeText={(t) => {
                    const clean = t.replace(/[^0-9.]/g, '');
                    setMonthlyInput(clean);
                    if (monthlyError && clean.trim()) setMonthlyError(false);
                  }}
                  keyboardType="decimal-pad"
                  placeholder="30000"
                  placeholderTextColor={colors.textSubtle}
                  style={[styles.inlineInput, monthlyError && styles.inputError]}
                  autoFocus
                />
                <TactilePressable onPress={handleSaveMonthly} style={styles.saveIconBtn}>
                  <Check size={18} color={colors.invertedText} strokeWidth={2.5} />
                </TactilePressable>
              </View>
              {monthlyError && (
                <Text style={styles.errorText}>Write something before submitting.</Text>
              )}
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
              <View
                style={[
                  styles.statusTag,
                  isMonthlyOver
                    ? styles.warningDanger
                    : isMonthlyNear
                    ? styles.warningSoft
                    : { backgroundColor: colors.black, borderWidth: 1, borderColor: colors.border },
                ]}>
                <Text
                  style={[
                    styles.statusTagText,
                    {
                      color: isMonthlyOver
                        ? colors.danger
                        : isMonthlyNear
                        ? colors.warning
                        : colors.textMuted,
                    },
                  ]}>
                  {monthlyPct}%
                </Text>
              </View>
            </View>
          )}

          <View style={styles.track}>
            <View
              style={[
                styles.fill,
                { width: `${Math.round(monthlyRatio * 100)}%`, backgroundColor: monthlyBarColor },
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
                  ? '100% hit: you passed this month’s limit.'
                  : '80%+ used: ease up a bit for the rest of the month.'}
              </Text>
            </View>
          )}
        </View>

        {/* Category Limits */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionEyebrow}>CATEGORY LIMITS</Text>
            <TactilePressable
              onPress={() => {
                if (!addingCatLimit && availableCategoriesForLimit.length > 0) {
                  setNewLimitCatId(availableCategoriesForLimit[0].id);
                }
                setAddingCatLimit((v) => !v);
              }}
              hitSlop={8}
              style={styles.addGoalBtn}>
              <Plus size={14} color={colors.invertedText} strokeWidth={2.5} />
              <Text style={styles.addGoalText}>
                {addingCatLimit ? 'Close' : 'Add Limit'}
              </Text>
            </TactilePressable>
          </View>

          {addingCatLimit && (
            <View style={styles.card}>
              {availableCategoriesForLimit.length === 0 ? (
                <Text style={styles.catSub}>
                  All expense categories already have limits.
                </Text>
              ) : (
                <>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.limitCatStrip}>
                    {availableCategoriesForLimit.map((c) => {
                      const active = newLimitCatId === c.id;
                      return (
                        <TactilePressable
                          key={c.id}
                          onPress={() => setNewLimitCatId(c.id)}
                          style={[
                            styles.limitCatChip,
                            active && styles.limitCatChipActive,
                          ]}>
                          <CategoryIcon
                            categoryId={c.id}
                            category={c}
                            size={13}
                            color={active ? colors.invertedText : colors.text}
                          />
                          <Text
                            style={[
                              styles.limitCatText,
                              active && styles.limitCatTextActive,
                            ]}>
                            {c.label}
                          </Text>
                        </TactilePressable>
                      );
                    })}
                  </ScrollView>

                  <View style={styles.periodRow}>
                    {(['weekly', 'monthly', 'annual'] as const).map((p) => {
                      const active = newLimitPeriod === p;
                      return (
                        <TactilePressable
                          key={p}
                          onPress={() => setNewLimitPeriod(p)}
                          style={[styles.periodChip, active && styles.periodChipActive]}>
                          <Text
                            style={[
                              styles.periodText,
                              active && styles.periodTextActive,
                            ]}>
                            {p}
                          </Text>
                        </TactilePressable>
                      );
                    })}
                  </View>

                  <View style={styles.inlineEditRow}>
                    <TextInput
                      value={newLimitAmount}
                      onChangeText={(t) => {
                        const clean = t.replace(/[^0-9.]/g, '');
                        setNewLimitAmount(clean);
                        if (newLimitError && clean.trim()) setNewLimitError(false);
                      }}
                      keyboardType="decimal-pad"
                      placeholder="Limit amount"
                      placeholderTextColor={colors.textSubtle}
                      style={[styles.inlineInput, newLimitError && styles.inputError]}
                    />
                    <TactilePressable
                      onPress={handleAddCategoryLimit}
                      style={styles.saveIconBtn}>
                      <Check size={18} color={colors.invertedText} strokeWidth={2.5} />
                    </TactilePressable>
                  </View>
                  {newLimitError && (
                    <Text style={styles.errorText}>Write something before submitting.</Text>
                  )}
                </>
              )}
            </View>
          )}

          {state.categoryBudgets.map((cb) => {
            const cat = getCategoryMeta(cb.categoryId, state.categories);
            const period = cb.period ?? 'monthly';
            const spent = spendByCatAndPeriod(cb.categoryId, period);
            const ratio = cb.limitMinor > 0 ? Math.min(1, spent / cb.limitMinor) : 0;
            const catPct = cb.limitMinor > 0 ? Math.round((spent / cb.limitMinor) * 100) : 0;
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
                      <Text style={styles.catTitle}>
                        {cat.label} • {period}
                      </Text>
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
                    <View
                      style={[
                        styles.statusTag,
                        isOver
                          ? styles.warningDanger
                          : isNear
                          ? styles.warningSoft
                          : { backgroundColor: colors.black, borderWidth: 1, borderColor: colors.border },
                      ]}>
                      <Text
                        style={[
                          styles.statusTagText,
                          {
                            color: isOver
                              ? colors.danger
                              : isNear
                              ? colors.warning
                              : colors.textMuted,
                          },
                        ]}>
                        {catPct}%
                      </Text>
                    </View>

                    <TactilePressable
                      onPress={() => {
                        if (isEditing) {
                          setEditingCatId(null);
                        } else {
                          setCatInput(minorToInputString(cb.limitMinor, state.currencyCode));
                          setCatPeriod(cb.period ?? 'monthly');
                          setEditingCatId(cb.categoryId);
                        }
                      }}
                      hitSlop={8}
                      style={styles.miniEditBtn}>
                      <Edit3 size={14} color={colors.textMuted} strokeWidth={2} />
                    </TactilePressable>

                    <TactilePressable
                      onPress={() => deleteCategoryBudget(cb.categoryId)}
                      hitSlop={8}
                      accessibilityLabel={`Delete ${cat.label} limit`}
                      style={styles.miniEditBtn}>
                      <Trash2 size={14} color={colors.danger} strokeWidth={2} />
                    </TactilePressable>
                  </View>
                </View>

                {isEditing ? (
                  <View style={styles.editCatWrap}>
                    <View style={styles.periodRow}>
                      {(['weekly', 'monthly', 'annual'] as const).map((p) => {
                        const active = catPeriod === p;
                        return (
                          <TactilePressable
                            key={p}
                            onPress={() => setCatPeriod(p)}
                            style={[styles.periodChip, active && styles.periodChipActive]}>
                            <Text
                              style={[
                                styles.periodText,
                                active && styles.periodTextActive,
                              ]}>
                              {p}
                            </Text>
                          </TactilePressable>
                        );
                      })}
                    </View>

                    <View style={styles.inlineEditRow}>
                      <TextInput
                        value={catInput}
                        onChangeText={(t) => {
                          const clean = t.replace(/[^0-9.]/g, '');
                          setCatInput(clean);
                          if (catEditError && clean.trim()) setCatEditError(false);
                        }}
                        keyboardType="decimal-pad"
                        style={[styles.inlineInput, catEditError && styles.inputError]}
                        autoFocus
                      />
                      <TactilePressable
                        onPress={() => handleSaveCategory(cb.categoryId)}
                        style={styles.saveIconBtn}>
                        <Check size={18} color={colors.invertedText} strokeWidth={2.5} />
                      </TactilePressable>
                    </View>
                    {catEditError && (
                      <Text style={styles.errorText}>Write something before submitting.</Text>
                    )}
                  </View>
                ) : (
                  <View style={styles.track}>
                    <View
                      style={[
                        styles.fill,
                        { width: `${Math.round(ratio * 100)}%`, backgroundColor: colors.positive },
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
                onChangeText={(t) => {
                  setGoalTitle(t);
                  if (goalError?.title && t.trim()) {
                    setGoalError((prev) => (prev ? { ...prev, title: false } : null));
                  }
                }}
                placeholder="Goal name (e.g. New Headphones)"
                placeholderTextColor={colors.textSubtle}
                style={[styles.goalInput, goalError?.title && styles.inputError]}
              />
              <TextInput
                value={goalDate}
                onChangeText={setGoalDate}
                placeholder="Target date (optional, e.g. Dec 2027)"
                placeholderTextColor={colors.textSubtle}
                style={styles.goalInput}
              />
              <View style={styles.inlineEditRow}>
                <TextInput
                  value={goalTarget}
                  onChangeText={(t) => {
                    const clean = t.replace(/[^0-9.]/g, '');
                    setGoalTarget(clean);
                    if (goalError?.target && clean.trim()) {
                      setGoalError((prev) => (prev ? { ...prev, target: false } : null));
                    }
                  }}
                  keyboardType="decimal-pad"
                  placeholder="Target amount"
                  placeholderTextColor={colors.textSubtle}
                  style={[styles.inlineInput, goalError?.target && styles.inputError]}
                />
                <TactilePressable onPress={handleCreateGoal} style={styles.saveIconBtn}>
                  <Check size={18} color={colors.invertedText} strokeWidth={2.5} />
                </TactilePressable>
              </View>
              {(goalError?.title || goalError?.target) && (
                <Text style={styles.errorText}>Write something before submitting.</Text>
              )}
            </View>
          )}

          {state.savingsGoals.map((goal) => {
            const pct =
              goal.targetMinor > 0
                ? Math.min(100, Math.round((goal.savedMinor / goal.targetMinor) * 100))
                : 0;
            const isContributing = contributingGoalId === goal.id;

            return (
              <View key={goal.id} style={styles.catBudgetCard}>
                <View style={styles.catBudgetTop}>
                  <View style={styles.flex}>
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
                      {goal.targetDate ? ` • ${goal.targetDate}` : ''}
                    </Text>
                  </View>

                  <TactilePressable
                    haptic="selection"
                    onPress={() => {
                      setContributingGoalId(isContributing ? null : goal.id);
                      setGoalContributeAmount('');
                    }}
                    style={styles.stashBtn}>
                    <Plus size={13} color={colors.invertedText} strokeWidth={2.5} />
                    <Text style={styles.stashBtnText}>
                      {isContributing ? 'Cancel' : `Add (${pct}%)`}
                    </Text>
                  </TactilePressable>
                </View>

                {isContributing && (
                  <View style={styles.editFieldWrap}>
                    <View style={styles.inlineEditRow}>
                      <TextInput
                        value={goalContributeAmount}
                        onChangeText={(t) => {
                          const clean = t.replace(/[^0-9.]/g, '');
                          setGoalContributeAmount(clean);
                          if (goalContributeError && clean.trim()) {
                            setGoalContributeError(false);
                          }
                        }}
                        keyboardType="decimal-pad"
                        placeholder="Enter amount to add"
                        placeholderTextColor={colors.textSubtle}
                        style={[styles.inlineInput, goalContributeError && styles.inputError]}
                        autoFocus
                      />
                      <TactilePressable
                        onPress={() => {
                          const addMinor = parseMajorToMinor(
                            goalContributeAmount,
                            state.currencyCode
                          );
                          if (!goalContributeAmount.trim() || addMinor <= 0) {
                            setGoalContributeError(true);
                            return;
                          }
                          const nextSaved = goal.savedMinor + addMinor;
                          if (
                            process.env.EXPO_OS === 'ios' ||
                            process.env.EXPO_OS === 'android'
                          ) {
                            Haptics.notificationAsync(
                              Haptics.NotificationFeedbackType.Success
                            ).catch(() => {});
                          }
                          contributeSavingsGoal(goal.id, addMinor);
                          if (
                            goal.savedMinor < goal.targetMinor &&
                            nextSaved >= goal.targetMinor
                          ) {
                            showMilestone(`Goal unlocked: ${goal.title}!`);
                          }
                          setGoalContributeError(false);
                          setContributingGoalId(null);
                          setGoalContributeAmount('');
                        }}
                        style={styles.saveIconBtn}>
                        <Check size={18} color={colors.invertedText} strokeWidth={2.5} />
                      </TactilePressable>
                    </View>
                    {goalContributeError && (
                      <Text style={styles.errorText}>Write something before submitting.</Text>
                    )}
                  </View>
                )}

                <View style={styles.track}>
                  <View
                    style={[
                      styles.fill,
                      { width: `${pct}%`, backgroundColor: colors.positive },
                    ]}
                  />
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const createStyles = (colors: AppColors, typography: AppTypography) =>
  StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.black,
  },
  flex: {
    flex: 1,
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
  milestoneCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.invertedBg,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  milestoneText: {
    fontFamily: fontFamily.bold,
    fontSize: 13,
    color: colors.invertedText,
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
  headerPills: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  rolloverGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  limitCatStrip: {
    gap: spacing.xs,
  },
  limitCatChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 34,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.black,
    borderWidth: 1,
    borderColor: colors.border,
  },
  limitCatChipActive: {
    backgroundColor: colors.invertedBg,
    borderColor: colors.invertedBg,
  },
  limitCatText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.textMuted,
  },
  limitCatTextActive: {
    fontFamily: fontFamily.bold,
    color: colors.invertedText,
  },
  rolloverPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.black,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rolloverPillActive: {
    backgroundColor: colors.invertedBg,
    borderColor: colors.invertedBg,
  },
  rolloverText: {
    fontFamily: fontFamily.semibold,
    fontSize: 11,
    color: colors.textMuted,
  },
  rolloverTextActive: {
    color: colors.invertedText,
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
  editCatWrap: {
    gap: spacing.xs,
  },
  periodRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  periodChip: {
    flex: 1,
    minHeight: 32,
    borderRadius: radius.pill,
    backgroundColor: colors.black,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodChipActive: {
    backgroundColor: colors.invertedBg,
    borderColor: colors.invertedBg,
  },
  periodText: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    color: colors.textMuted,
    textTransform: 'capitalize',
  },
  periodTextActive: {
    color: colors.invertedText,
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
  editFieldWrap: {
    gap: spacing.xs,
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
