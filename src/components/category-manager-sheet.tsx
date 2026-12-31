import { ArrowDown, ArrowUp, GitMerge, Plus, X } from 'lucide-react-native';
import React, { useState } from 'react';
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
import { TactilePressable } from '@/components/tactile-pressable';
import { CATEGORY_EMOJIS, CATEGORY_SWATCHES } from '@/constants/categories';
import { useAppStore } from '@/store/app-store';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';
import type { CategoryId } from '@/types/finance';

interface CategoryManagerSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function CategoryManagerSheet({ visible, onClose }: CategoryManagerSheetProps) {
  const insets = useSafeAreaInsets();
  const { state, addCategory, moveCategory, mergeCategories } = useAppStore();

  const [newName, setNewName] = useState('');
  const [newEmoji, setNewEmoji] = useState<string>('✨');
  const [newColor, setNewColor] = useState<string>(CATEGORY_SWATCHES[0]);
  const [newType, setNewType] = useState<'expense' | 'income'>('expense');
  const [parentId, setParentId] = useState<CategoryId | undefined>(undefined);
  const [mergeSource, setMergeSource] = useState<CategoryId | null>(null);

  const handleCreate = () => {
    if (!newName.trim()) return;
    addCategory({
      label: newName.trim(),
      type: newType,
      group: 'Custom',
      iconName: 'tag',
      emoji: newEmoji,
      color: newColor,
      parentId,
    });
    setNewName('');
    setParentId(undefined);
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
            <Text style={styles.title}>Categories</Text>
            <Text style={styles.subtitle}>Add, reorder, or merge into another</Text>
          </View>
          <TactilePressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
            <X size={20} color={colors.text} />
          </TactilePressable>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}>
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
                      {t === 'expense' ? 'Spend' : 'Income'}
                    </Text>
                  </TactilePressable>
                );
              })}
            </View>

            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="Name (e.g. Matcha, Gym)"
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
            />

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.emojiStrip}>
              {CATEGORY_EMOJIS.map((em) => {
                const active = newEmoji === em;
                return (
                  <TactilePressable
                    key={em}
                    onPress={() => setNewEmoji(em)}
                    style={[styles.emojiChip, active && styles.emojiChipActive]}>
                    <Text style={styles.emojiText}>{em}</Text>
                  </TactilePressable>
                );
              })}
            </ScrollView>

            <View style={styles.swatchRow}>
              {CATEGORY_SWATCHES.map((sw) => {
                const active = newColor === sw;
                return (
                  <TactilePressable
                    key={sw}
                    onPress={() => setNewColor(sw)}
                    style={[
                      styles.swatch,
                      { backgroundColor: sw },
                      active && styles.swatchActive,
                    ]}>
                    <View />
                  </TactilePressable>
                );
              })}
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
              {state.categories
                .filter((c) => !c.parentId)
                .slice(0, 6)
                .map((c) => {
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
                Tap target category to merge into, or cancel
              </Text>
              <TactilePressable onPress={() => setMergeSource(null)}>
                <Text style={styles.mergeCancel}>Cancel</Text>
              </TactilePressable>
            </View>
          )}

          {/* Existing Categories List */}
          <View style={styles.card}>
            <Text style={styles.eyebrow}>ORDER & MERGE</Text>
            {state.categories.map((cat, idx) => {
              const isMergeSource = mergeSource === cat.id;
              const parentLabel = cat.parentId
                ? state.categories.find((p) => p.id === cat.parentId)?.label
                : undefined;

              return (
                <View
                  key={cat.id}
                  style={[styles.catRow, idx > 0 && styles.rowDivider]}>
                  <TactilePressable
                    disabled={!mergeSource || isMergeSource}
                    onPress={() => {
                      if (mergeSource && !isMergeSource) {
                        mergeCategories(mergeSource, cat.id);
                        setMergeSource(null);
                      }
                    }}
                    style={styles.catLeft}>
                    <View
                      style={[
                        styles.catDot,
                        { backgroundColor: cat.color ?? colors.text },
                      ]}
                    />
                    <CategoryIcon categoryId={cat.id} category={cat} size={16} color={colors.text} />
                    <View>
                      <Text style={styles.catTitle}>{cat.label}</Text>
                      {parentLabel && (
                        <Text style={styles.catSub}>Sub of {parentLabel}</Text>
                      )}
                    </View>
                  </TactilePressable>

                  <View style={styles.catActions}>
                    <TactilePressable
                      onPress={() => moveCategory(cat.id, 'up')}
                      disabled={idx === 0}
                      style={styles.miniBtn}>
                      <ArrowUp
                        size={15}
                        color={idx === 0 ? colors.textSubtle : colors.textMuted}
                      />
                    </TactilePressable>
                    <TactilePressable
                      onPress={() => moveCategory(cat.id, 'down')}
                      disabled={idx === state.categories.length - 1}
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
                    {!cat.isStarter && (
                      <TactilePressable
                        onPress={() => setMergeSource(isMergeSource ? null : cat.id)}
                        style={[styles.miniBtn, isMergeSource && styles.miniBtnActive]}>
                        <GitMerge
                          size={15}
                          color={isMergeSource ? colors.invertedText : colors.textMuted}
                        />
                      </TactilePressable>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
    paddingBottom: spacing.xxl,
  },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
    padding: spacing.md,
    gap: spacing.sm,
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
    minHeight: 36,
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
    gap: spacing.sm,
    paddingVertical: 4,
  },
  swatch: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  swatchActive: {
    borderColor: colors.text,
    transform: [{ scale: 1.15 }],
  },
  parentChip: {
    minHeight: 32,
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
    minHeight: 46,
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
    gap: 4,
  },
  miniBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniBtnActive: {
    backgroundColor: colors.invertedBg,
  },
});
