import { ArrowDown, ArrowUp, GitMerge, Plus, X, Zap } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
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
import {
  CATEGORY_EMOJIS,
  EXPENSE_CATEGORY_COLOR,
  INCOME_CATEGORY_COLOR,
} from '@/constants/categories';
import { useAppStore } from '@/store/app-store';
import { type AppColors, type AppTypography, fontFamily, radius, spacing } from '@/theme';
import { useAppTheme, useThemedStyles } from '@/theme/use-app-theme';
import type { CategoryId, CategoryMeta } from '@/types/finance';
import { formatMinorUnits, parseMajorToMinor } from '@/utils/money';

interface CategoriesScreenProps {
  embedded?: boolean;
  onClose?: () => void;
}

export function CategoriesScreen({ embedded = false, onClose }: CategoriesScreenProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const {
    state,
    addCategory,
    moveCategory,
    mergeCategories,
    addFavorite,
    removeFavorite,
  } = useAppStore();

  const [newName, setNewName] = useState('');
  const [newEmoji, setNewEmoji] = useState<string>('✨');
  const [customEmojiInput, setCustomEmojiInput] = useState('');
  const [newType, setNewType] = useState<'expense' | 'income'>('expense');
  const [parentId, setParentId] = useState<CategoryId | undefined>(undefined);
  const [mergeSource, setMergeSource] = useState<CategoryId | null>(null);
  const [quickTapTarget, setQuickTapTarget] = useState<CategoryMeta | null>(null);
  const [quickTapAmount, setQuickTapAmount] = useState('100');
  const [quickTapError, setQuickTapError] = useState(false);
  const [newNameError, setNewNameError] = useState(false);

  const newColor =
    newType === 'income' ? INCOME_CATEGORY_COLOR : EXPENSE_CATEGORY_COLOR;

  const favoriteByCategoryId = useMemo(() => {
    const map = new Map<string, string>();
    for (const fav of state.favorites) {
      map.set(fav.categoryId, fav.id);
    }
    return map;
  }, [state.favorites]);

  const handleSelectCustomEmoji = (text: string) => {
    setCustomEmojiInput(text);
    const trimmed = text.trim();
    if (trimmed.length > 0) {
      setNewEmoji(trimmed);
    }
  };

  const handleCreate = () => {
    if (!newName.trim()) {
      setNewNameError(true);
      return;
    }
    addCategory({
      label: newName.trim(),
      type: newType,
      group: 'Custom',
      iconName: 'tag',
      emoji: newEmoji || '✨',
      color: newColor,
      parentId,
    });
    setNewName('');
    setNewNameError(false);
    setCustomEmojiInput('');
    setParentId(undefined);
  };

  const handleToggleQuickTap = (cat: CategoryMeta) => {
    const existingFavId = favoriteByCategoryId.get(cat.id);
    if (existingFavId) {
      removeFavorite(existingFavId);
      if (quickTapTarget?.id === cat.id) setQuickTapTarget(null);
      return;
    }
    setQuickTapTarget(cat);
    setQuickTapAmount('100');
  };

  const handleSaveQuickTap = () => {
    if (!quickTapTarget) return;
    const minor = parseMajorToMinor(quickTapAmount, state.currencyCode);
    if (!quickTapAmount.trim() || minor <= 0) {
      setQuickTapError(true);
      return;
    }
    addFavorite({
      label: quickTapTarget.label,
      categoryId: quickTapTarget.id,
      amountMinor: minor,
      type: quickTapTarget.type === 'income' ? 'income' : 'expense',
    });
    setQuickTapError(false);
    setQuickTapTarget(null);
  };

  const topLevelCategories = useMemo(
    () => state.categories.filter((c) => !c.parentId),
    [state.categories]
  );

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: embedded
            ? process.env.EXPO_OS === 'ios'
              ? spacing.lg
              : insets.top + spacing.md
            : insets.top + spacing.md,
          paddingBottom: embedded ? insets.bottom + spacing.md : 0,
        },
      ]}>
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text style={styles.title}>Categories</Text>
          <Text style={styles.subtitle}>
            Organize, merge, or pin categories to Quick Tap
          </Text>
        </View>
        {embedded && onClose && (
          <TactilePressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
            <X size={20} color={colors.text} />
          </TactilePressable>
        )}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}>
        {/* Quick Tap Active Strip */}
        <View style={styles.card}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.titleWithHelp}>
              <Zap size={14} color={colors.text} strokeWidth={2.4} />
              <Text style={styles.eyebrow}>QUICK TAP CATEGORIES</Text>
              <HelpTooltipButton
                title="Quick Tap"
                body="Pin your most frequent categories here for one-tap logging from the Home screen. Tap the lightning icon on any category below to add or remove it."
              />
            </View>
            <Text style={styles.countText}>{state.favorites.length} active</Text>
          </View>

          {state.favorites.length === 0 ? (
            <Text style={styles.helperText}>
              Tap the ⚡ icon on any category below to pin it to Quick Tap.
            </Text>
          ) : (
            <View style={styles.favWrap}>
              {state.favorites.map((fav) => {
                const cat = state.categories.find((c) => c.id === fav.categoryId);
                return (
                  <View key={fav.id} style={styles.favPill}>
                    <CategoryIcon
                      categoryId={fav.categoryId}
                      category={cat}
                      size={14}
                      color={colors.text}
                    />
                    <Text style={styles.favLabel}>{fav.label}</Text>
                    <Text style={styles.favAmount}>
                      {formatMinorUnits(fav.amountMinor, state.currencyCode, {
                        hidden: state.hideAmounts,
                        omitDecimalsIfZero: true,
                      })}
                    </Text>
                    <TactilePressable
                      onPress={() => removeFavorite(fav.id)}
                      hitSlop={8}
                      accessibilityLabel={`Remove ${fav.label} from Quick Tap`}
                      style={styles.favRemoveBtn}>
                      <X size={13} color={colors.textMuted} />
                    </TactilePressable>
                  </View>
                );
              })}
            </View>
          )}

          {quickTapTarget && (
            <View style={styles.quickTapPrompt}>
              <Text style={styles.quickTapPromptText}>
                Default amount for {quickTapTarget.label}
              </Text>
              <View style={styles.inlineRow}>
                <TextInput
                  value={quickTapAmount}
                  onChangeText={(t) => {
                    const clean = t.replace(/[^0-9.]/g, '');
                    setQuickTapAmount(clean);
                    if (quickTapError && clean.trim()) setQuickTapError(false);
                  }}
                  keyboardType="decimal-pad"
                  placeholder="100"
                  placeholderTextColor={colors.textSubtle}
                  style={[styles.input, styles.flex, quickTapError && styles.inputError]}
                  autoFocus
                />
                <TactilePressable onPress={handleSaveQuickTap} style={styles.saveQuickBtn}>
                  <Text style={styles.saveQuickText}>Pin</Text>
                </TactilePressable>
                <TactilePressable
                  onPress={() => {
                    setQuickTapTarget(null);
                    setQuickTapError(false);
                  }}
                  style={styles.cancelQuickBtn}>
                  <X size={16} color={colors.textMuted} />
                </TactilePressable>
              </View>
              {quickTapError && (
                <Text style={styles.errorText}>Write something before submitting.</Text>
              )}
            </View>
          )}
        </View>

        {/* Create Custom Category / Sub-Category */}
        <View style={styles.card}>
          <Text style={styles.eyebrow}>NEW CATEGORY / SUB-CATEGORY</Text>

          <View style={styles.typeRow}>
            {(['expense', 'income'] as const).map((t) => {
              const active = newType === t;
              return (
                <TactilePressable
                  key={t}
                  onPress={() => setNewType(t)}
                  style={[styles.typeChip, active && styles.typeChipActive]}>
                  <Text style={[styles.typeText, active && styles.typeTextActive]}>
                    {t === 'expense' ? 'Spend (Red)' : 'Income (Green)'}
                  </Text>
                </TactilePressable>
              );
            })}
          </View>

          <TextInput
            value={newName}
            onChangeText={(t) => {
              setNewName(t);
              if (newNameError && t.trim()) setNewNameError(false);
            }}
            placeholder="Name (e.g. Matcha, Gym)"
            placeholderTextColor={colors.textSubtle}
            style={[styles.input, newNameError && styles.inputError]}
          />
          {newNameError && (
            <Text style={styles.errorText}>Write something before submitting.</Text>
          )}

          <View style={styles.emojiInputRow}>
            <View style={styles.emojiPreviewBox}>
              <Text style={styles.emojiPreviewText}>{newEmoji}</Text>
            </View>
            <TextInput
              value={customEmojiInput}
              onChangeText={handleSelectCustomEmoji}
              placeholder="Or type any custom emoji..."
              placeholderTextColor={colors.textSubtle}
              maxLength={4}
              style={[styles.input, styles.flex]}
            />
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.emojiStrip}>
            {CATEGORY_EMOJIS.map((em) => {
              const active = newEmoji === em;
              return (
                <TactilePressable
                  key={em}
                  onPress={() => {
                    setNewEmoji(em);
                    setCustomEmojiInput('');
                  }}
                  style={[styles.emojiChip, active && styles.emojiChipActive]}>
                  <Text style={styles.emojiText}>{em}</Text>
                </TactilePressable>
              );
            })}
          </ScrollView>

          {/* Two semantic category colors only: Red for Expense, Green for Income */}
          <View style={styles.swatchRow}>
            <TactilePressable
              onPress={() => setNewType('expense')}
              style={[
                styles.colorModePill,
                newType === 'expense' && styles.colorModePillActive,
              ]}>
              <View style={[styles.swatchDot, { backgroundColor: colors.danger }]} />
              <Text
                style={[
                  styles.colorModeText,
                  newType === 'expense' && styles.colorModeTextActive,
                ]}>
                Expense • Red
              </Text>
            </TactilePressable>

            <TactilePressable
              onPress={() => setNewType('income')}
              style={[
                styles.colorModePill,
                newType === 'income' && styles.colorModePillActive,
              ]}>
              <View style={[styles.swatchDot, { backgroundColor: colors.positive }]} />
              <Text
                style={[
                  styles.colorModeText,
                  newType === 'income' && styles.colorModeTextActive,
                ]}>
                Income • Green
              </Text>
            </TactilePressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.emojiStrip}>
            <TactilePressable
              onPress={() => setParentId(undefined)}
              style={[styles.parentChip, !parentId && styles.parentChipActive]}>
              <Text style={[styles.parentText, !parentId && styles.parentTextActive]}>
                Top-level
              </Text>
            </TactilePressable>
            {topLevelCategories.slice(0, 8).map((c) => {
              const active = parentId === c.id;
              return (
                <TactilePressable
                  key={c.id}
                  onPress={() => setParentId(c.id)}
                  style={[styles.parentChip, active && styles.parentChipActive]}>
                  <Text style={[styles.parentText, active && styles.parentTextActive]}>
                    Sub of {c.label}
                  </Text>
                </TactilePressable>
              );
            })}
          </ScrollView>

          <TactilePressable onPress={handleCreate} style={styles.createBtn}>
            <Plus size={16} color={colors.invertedText} strokeWidth={2.5} />
            <Text style={styles.createBtnText}>Add Category</Text>
          </TactilePressable>
        </View>

        {mergeSource && (
          <View style={styles.mergeBanner}>
            <Text style={styles.mergeBannerText}>
              Tap Merge on any main or sub-category to combine into it
            </Text>
            <TactilePressable onPress={() => setMergeSource(null)} hitSlop={8}>
              <Text style={styles.mergeCancel}>Cancel</Text>
            </TactilePressable>
          </View>
        )}

        {/* Existing Categories List */}
        <View style={styles.card}>
          <Text style={styles.eyebrow}>ALL CATEGORIES • ORDER &amp; MERGE</Text>
          {state.categories.map((cat, idx) => {
            const isMergeSource = mergeSource === cat.id;
            const isMergeTarget = Boolean(mergeSource && !isMergeSource);
            const isQuickTapped = favoriteByCategoryId.has(cat.id);
            const parentLabel = cat.parentId
              ? state.categories.find((p) => p.id === cat.parentId)?.label
              : undefined;
            const dotColor =
              cat.type === 'income' ? colors.positive : colors.danger;

            return (
              <View key={cat.id} style={[styles.catRow, idx > 0 && styles.rowDivider]}>
                <TactilePressable
                  disabled={!isMergeTarget}
                  onPress={() => {
                    if (mergeSource && !isMergeSource) {
                      mergeCategories(mergeSource, cat.id);
                      setMergeSource(null);
                    }
                  }}
                  style={styles.catLeft}>
                  <View style={[styles.catDot, { backgroundColor: dotColor }]} />
                  <CategoryIcon
                    categoryId={cat.id}
                    category={cat}
                    size={16}
                    color={colors.text}
                  />
                  <View style={styles.flex}>
                    <Text style={styles.catTitle} numberOfLines={1}>
                      {cat.label}
                    </Text>
                    {(parentLabel || cat.examples) && (
                      <Text style={styles.catSub} numberOfLines={1}>
                        {parentLabel ? `Sub of ${parentLabel}` : cat.examples}
                      </Text>
                    )}
                  </View>
                </TactilePressable>

                <View style={styles.catActions}>
                  <TactilePressable
                    onPress={() => handleToggleQuickTap(cat)}
                    accessibilityLabel={
                      isQuickTapped
                        ? `Remove ${cat.label} from Quick Tap`
                        : `Add ${cat.label} to Quick Tap`
                    }
                    style={[styles.miniBtn, isQuickTapped && styles.miniBtnActive]}>
                    <Zap
                      size={14}
                      color={isQuickTapped ? colors.invertedText : colors.textMuted}
                      strokeWidth={2.2}
                    />
                  </TactilePressable>

                  <TactilePressable
                    onPress={() => moveCategory(cat.id, 'up')}
                    disabled={idx === 0}
                    accessibilityLabel={`Move ${cat.label} up`}
                    style={styles.miniBtn}>
                    <ArrowUp
                      size={15}
                      color={idx === 0 ? colors.textSubtle : colors.textMuted}
                    />
                  </TactilePressable>
                  <TactilePressable
                    onPress={() => moveCategory(cat.id, 'down')}
                    disabled={idx === state.categories.length - 1}
                    accessibilityLabel={`Move ${cat.label} down`}
                    style={styles.miniBtn}>
                    <ArrowDown
                      size={15}
                      color={
                        idx === state.categories.length - 1
                          ? colors.textSubtle
                          : colors.textMuted
                      }
                    />
                  </TactilePressable>

                  <TactilePressable
                    onPress={() => {
                      if (isMergeTarget && mergeSource) {
                        mergeCategories(mergeSource, cat.id);
                        setMergeSource(null);
                      } else {
                        setMergeSource(isMergeSource ? null : cat.id);
                      }
                    }}
                    accessibilityLabel={
                      isMergeTarget
                        ? `Merge into ${cat.label}`
                        : `Merge ${cat.label}`
                    }
                    style={[
                      styles.miniBtn,
                      isMergeSource && styles.miniBtnActive,
                      isMergeTarget && styles.miniBtnTarget,
                    ]}>
                    <GitMerge
                      size={15}
                      color={
                        isMergeSource
                          ? colors.invertedText
                          : isMergeTarget
                          ? colors.positive
                          : colors.textMuted
                      }
                    />
                  </TactilePressable>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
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
      gap: spacing.sm,
    },
    title: {
      ...typography.h1,
    },
    subtitle: {
      ...typography.caption,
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
    scrollContent: {
      gap: spacing.lg,
      paddingBottom: spacing.xxxl,
    },
    card: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.xl,
      borderCurve: 'continuous',
      padding: spacing.md,
      gap: spacing.sm,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    titleWithHelp: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    countText: {
      ...typography.micro,
      color: colors.textMuted,
    },
    helperText: {
      ...typography.caption,
    },
    favWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    favPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: colors.cardElevated,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      borderRadius: radius.pill,
      paddingLeft: spacing.sm,
      paddingRight: 6,
      minHeight: 36,
    },
    favLabel: {
      fontFamily: fontFamily.semibold,
      fontSize: 12,
      color: colors.text,
    },
    favAmount: {
      fontFamily: fontFamily.medium,
      fontSize: 11,
      fontVariant: ['tabular-nums'],
      color: colors.textMuted,
    },
    favRemoveBtn: {
      width: 24,
      height: 24,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    quickTapPrompt: {
      marginTop: spacing.xs,
      paddingTop: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      gap: spacing.xs,
    },
    quickTapPromptText: {
      fontFamily: fontFamily.semibold,
      fontSize: 12,
      color: colors.text,
    },
    inlineRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    saveQuickBtn: {
      minHeight: 44,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.md,
      backgroundColor: colors.invertedBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    saveQuickText: {
      fontFamily: fontFamily.bold,
      fontSize: 13,
      color: colors.invertedText,
    },
    cancelQuickBtn: {
      width: 44,
      height: 44,
      borderRadius: radius.md,
      backgroundColor: colors.cardElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    eyebrow: {
      ...typography.micro,
      letterSpacing: 0.9,
    },
    typeRow: {
      flexDirection: 'row',
      gap: spacing.xs,
    },
    typeChip: {
      flex: 1,
      minHeight: 38,
      borderRadius: radius.pill,
      backgroundColor: colors.black,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    typeChipActive: {
      backgroundColor: colors.invertedBg,
      borderColor: colors.invertedBg,
    },
    typeText: {
      fontFamily: fontFamily.semibold,
      fontSize: 13,
      color: colors.textMuted,
    },
    typeTextActive: {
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
    emojiInputRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    emojiPreviewBox: {
      width: 44,
      height: 44,
      borderRadius: radius.md,
      backgroundColor: colors.cardElevated,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emojiPreviewText: {
      fontSize: 20,
    },
    emojiStrip: {
      gap: spacing.xs,
    },
    emojiChip: {
      width: 40,
      height: 40,
      borderRadius: radius.md,
      backgroundColor: colors.black,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emojiChipActive: {
      borderColor: colors.text,
      backgroundColor: colors.cardElevated,
    },
    emojiText: {
      fontSize: 18,
    },
    swatchRow: {
      flexDirection: 'row',
      gap: spacing.xs,
      paddingVertical: 2,
    },
    colorModePill: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      minHeight: 36,
      borderRadius: radius.pill,
      backgroundColor: colors.black,
      borderWidth: 1,
      borderColor: colors.border,
    },
    colorModePillActive: {
      borderColor: colors.borderActive,
      backgroundColor: colors.cardElevated,
    },
    swatchDot: {
      width: 10,
      height: 10,
      borderRadius: radius.pill,
    },
    colorModeText: {
      fontFamily: fontFamily.medium,
      fontSize: 12,
      color: colors.textMuted,
    },
    colorModeTextActive: {
      fontFamily: fontFamily.semibold,
      color: colors.text,
    },
    parentChip: {
      minHeight: 34,
      paddingHorizontal: spacing.md,
      borderRadius: radius.pill,
      backgroundColor: colors.black,
      borderWidth: 1,
      borderColor: colors.border,
      justifyContent: 'center',
    },
    parentChipActive: {
      backgroundColor: colors.invertedBg,
      borderColor: colors.invertedBg,
    },
    parentText: {
      fontFamily: fontFamily.medium,
      fontSize: 12,
      color: colors.textMuted,
    },
    parentTextActive: {
      fontFamily: fontFamily.bold,
      color: colors.invertedText,
    },
    createBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      minHeight: 46,
      borderRadius: radius.pill,
      backgroundColor: colors.invertedBg,
      marginTop: spacing.xs,
    },
    createBtnText: {
      fontFamily: fontFamily.bold,
      fontSize: 14,
      color: colors.invertedText,
    },
    mergeBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.cardElevated,
      borderWidth: 1,
      borderColor: colors.text,
      borderRadius: radius.md,
      padding: spacing.md,
      gap: spacing.sm,
    },
    mergeBannerText: {
      flex: 1,
      fontFamily: fontFamily.medium,
      fontSize: 12,
      color: colors.text,
    },
    mergeCancel: {
      fontFamily: fontFamily.bold,
      fontSize: 12,
      color: colors.danger,
    },
    catRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 52,
      gap: spacing.xs,
    },
    rowDivider: {
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: spacing.xs,
    },
    catLeft: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    catDot: {
      width: 8,
      height: 8,
      borderRadius: radius.pill,
    },
    catTitle: {
      fontFamily: fontFamily.semibold,
      fontSize: 14,
      color: colors.text,
    },
    catSub: {
      fontFamily: fontFamily.regular,
      fontSize: 11,
      color: colors.textMuted,
    },
    catActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
    },
    miniBtn: {
      width: 34,
      height: 36,
      borderRadius: radius.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    miniBtnActive: {
      backgroundColor: colors.invertedBg,
    },
    miniBtnTarget: {
      backgroundColor: colors.positiveBg,
      borderWidth: 1,
      borderColor: colors.positive,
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
