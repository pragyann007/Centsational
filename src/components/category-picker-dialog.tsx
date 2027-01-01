import { Plus, Search, X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CategoryIcon } from '@/components/category-icon';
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

interface CategoryPickerDialogProps {
  visible: boolean;
  initialMode: 'expense' | 'income';
  selectedId: CategoryId;
  onSelect: (id: CategoryId, mode: 'expense' | 'income') => void;
  onClose: () => void;
}

interface CatalogSection {
  title: string;
  data: CategoryMeta[];
}

export function CategoryPickerDialog({
  visible,
  initialMode,
  selectedId,
  onSelect,
  onClose,
}: CategoryPickerDialogProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { state, addCategory } = useAppStore();

  const [mode, setMode] = useState<'expense' | 'income'>(initialMode);
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customEmoji, setCustomEmoji] = useState<string>('✨');
  const [nameError, setNameError] = useState(false);

  const sections = useMemo<CatalogSection[]>(() => {
    const q = query.trim().toLowerCase();
    const filtered = state.categories.filter((cat) => {
      const matchesMode = cat.type === mode || cat.type === 'both';
      if (!matchesMode) return false;
      if (!q) return true;
      return (
        cat.label.toLowerCase().includes(q) ||
        cat.group.toLowerCase().includes(q) ||
        (cat.examples?.toLowerCase().includes(q) ?? false)
      );
    });

    const groups = new Map<string, CategoryMeta[]>();
    for (const cat of filtered) {
      const key = cat.group || 'General';
      const list = groups.get(key);
      if (list) {
        list.push(cat);
      } else {
        groups.set(key, [cat]);
      }
    }
    return Array.from(groups.entries()).map(([title, data]) => ({ title, data }));
  }, [mode, query, state.categories]);

  const handleCreateCustom = () => {
    const clean = customName.trim();
    if (!clean) {
      setNameError(true);
      return;
    }
    addCategory({
      label: clean,
      type: mode,
      group: 'Custom',
      iconName: 'tag',
      emoji: customEmoji,
      color: mode === 'income' ? INCOME_CATEGORY_COLOR : EXPENSE_CATEGORY_COLOR,
    });
    setCustomName('');
    setNameError(false);
    setCreating(false);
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
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Pick Category</Text>
          <View style={styles.headerActions}>
            <TactilePressable
              onPress={() => setCreating((v) => !v)}
              style={styles.createPill}
              hitSlop={6}>
              <Plus size={14} color={colors.invertedText} strokeWidth={2.5} />
              <Text style={styles.createPillText}>
                {creating ? 'Close' : 'Create Custom'}
              </Text>
            </TactilePressable>
            <TactilePressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
              <X size={20} color={colors.text} />
            </TactilePressable>
          </View>
        </View>

        {/* Expense / Income Tab Switch */}
        <View style={styles.modeToggle}>
          {(['expense', 'income'] as const).map((tab) => {
            const active = mode === tab;
            return (
              <TactilePressable
                key={tab}
                haptic="selection"
                onPress={() => setMode(tab)}
                style={[styles.modeBtn, active && styles.modeBtnActive]}>
                <Text style={[styles.modeText, active && styles.modeTextActive]}>
                  {tab === 'expense' ? 'Expense' : 'Income'}
                </Text>
              </TactilePressable>
            );
          })}
        </View>

        {/* Instant Search */}
        <View style={styles.searchBox}>
          <Search size={17} color={colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search momos, uber, netflix, salary..."
            placeholderTextColor={colors.textSubtle}
            style={styles.searchInput}
          />
          {query.length > 0 && (
            <TactilePressable onPress={() => setQuery('')} hitSlop={8}>
              <X size={16} color={colors.textMuted} />
            </TactilePressable>
          )}
        </View>

        {/* Inline Custom Category Creator */}
        {creating && (
          <View style={styles.creatorCard}>
            <TextInput
              value={customName}
              onChangeText={(t) => {
                setCustomName(t);
                if (nameError && t.trim()) setNameError(false);
              }}
              placeholder={`New ${mode} category name...`}
              placeholderTextColor={colors.textSubtle}
              style={[styles.creatorInput, nameError && styles.inputError]}
              autoFocus
            />
            {nameError && (
              <Text style={styles.errorText}>Write something before submitting.</Text>
            )}
            <View style={styles.creatorBottom}>
              <View style={styles.emojiRow}>
                {CATEGORY_EMOJIS.slice(0, 7).map((em) => (
                  <TactilePressable
                    key={em}
                    onPress={() => setCustomEmoji(em)}
                    style={[
                      styles.emojiBtn,
                      customEmoji === em && styles.emojiBtnActive,
                    ]}>
                    <Text style={styles.emojiChar}>{em}</Text>
                  </TactilePressable>
                ))}
              </View>
              <TactilePressable onPress={handleCreateCustom} style={styles.saveCustomBtn}>
                <Text style={styles.saveCustomText}>Add</Text>
              </TactilePressable>
            </View>
          </View>
        )}

        {/* Grouped Catalog */}
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          stickySectionHeadersEnabled={false}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>No matching categories</Text>
            </View>
          }
          renderSectionHeader={({ section }) => (
            <Text style={styles.groupHeader}>{section.title.toUpperCase()}</Text>
          )}
          renderItem={({ item }) => {
            const active = item.id === selectedId;
            return (
              <TactilePressable
                haptic="selection"
                onPress={() => {
                  onSelect(item.id, mode);
                  onClose();
                }}
                style={[styles.catRow, active && styles.catRowActive]}>
                <View style={[styles.iconBox, active && styles.iconBoxActive]}>
                  <CategoryIcon
                    categoryId={item.id}
                    category={item}
                    size={18}
                    color={active ? colors.invertedText : colors.text}
                  />
                </View>

                <View style={styles.catMeta}>
                  <Text style={[styles.catLabel, active && styles.catLabelActive]}>
                    {item.label}
                  </Text>
                  {item.examples && (
                    <Text
                      numberOfLines={1}
                      style={[styles.catExamples, active && styles.catExamplesActive]}>
                      {item.examples}
                    </Text>
                  )}
                </View>
              </TactilePressable>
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
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    ...typography.h2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  createPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
  },
  createPillText: {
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
  modeToggle: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    padding: 4,
    gap: 4,
  },
  modeBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeBtnActive: {
    backgroundColor: colors.invertedBg,
  },
  modeText: {
    fontFamily: fontFamily.semibold,
    fontSize: 13,
    color: colors.textMuted,
  },
  modeTextActive: {
    fontFamily: fontFamily.bold,
    color: colors.invertedText,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    minHeight: 46,
  },
  searchInput: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: 14,
    color: colors.text,
  },
  creatorCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  creatorInput: {
    backgroundColor: colors.black,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 42,
    fontFamily: fontFamily.medium,
    fontSize: 14,
    color: colors.text,
  },
  creatorBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  emojiRow: {
    flexDirection: 'row',
    gap: 4,
  },
  emojiBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: colors.black,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiBtnActive: {
    borderColor: colors.text,
    backgroundColor: colors.cardElevated,
  },
  emojiChar: {
    fontSize: 16,
  },
  saveCustomBtn: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
    justifyContent: 'center',
  },
  saveCustomText: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    color: colors.invertedText,
  },
  listContent: {
    paddingBottom: spacing.xxl,
  },
  groupHeader: {
    fontFamily: fontFamily.bold,
    fontSize: 11,
    letterSpacing: 0.9,
    color: colors.textMuted,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 58,
    marginBottom: spacing.xs,
  },
  catRowActive: {
    backgroundColor: colors.invertedBg,
    borderColor: colors.invertedBg,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxActive: {
    backgroundColor: '#E5E5EA',
    borderColor: '#D1D1D6',
  },
  catMeta: {
    flex: 1,
    gap: 1,
  },
  catLabel: {
    fontFamily: fontFamily.semibold,
    fontSize: 15,
    color: colors.text,
  },
  catLabelActive: {
    color: colors.invertedText,
  },
  catExamples: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: colors.textMuted,
  },
  catExamplesActive: {
    color: '#3A3A3C',
  },
  emptyBox: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: fontFamily.medium,
    fontSize: 14,
    color: colors.textMuted,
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
