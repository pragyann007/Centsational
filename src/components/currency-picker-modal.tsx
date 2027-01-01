import { Check, Search, X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TactilePressable } from '@/components/tactile-pressable';
import { type AppColors, type AppTypography, fontFamily, radius, spacing } from '@/theme';
import { useAppTheme, useThemedStyles } from '@/theme/use-app-theme';
import type { CurrencyCode } from '@/types/finance';
import { CURRENCIES } from '@/utils/money';

interface CurrencyPickerModalProps {
  visible: boolean;
  selectedCode: CurrencyCode;
  onSelect: (code: CurrencyCode) => void;
  onClose: () => void;
}

export function CurrencyPickerModal({
  visible,
  selectedCode,
  onSelect,
  onClose,
}: CurrencyPickerModalProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CURRENCIES;
    return CURRENCIES.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.symbol.toLowerCase().includes(q)
    );
  }, [query]);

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
            <Text style={styles.title}>Select Currency</Text>
            <Text style={styles.subtitle}>Applies to all wallets and ledgers</Text>
          </View>
          <TactilePressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
            <X size={20} color={colors.text} />
          </TactilePressable>
        </View>

        <View style={styles.searchBox}>
          <Search size={18} color={colors.textMuted} strokeWidth={2} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search NPR, USD, EUR..."
            placeholderTextColor={colors.textSubtle}
            style={styles.searchInput}
            autoCapitalize="characters"
            returnKeyType="done"
          />
        </View>

        <ScrollView
          contentContainerStyle={styles.grid}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {filtered.map((item) => {
            const isSelected = item.code === selectedCode;
            return (
              <TactilePressable
                key={item.code}
                haptic="selection"
                onPress={() => {
                  onSelect(item.code);
                  onClose();
                }}
                style={[styles.card, isSelected && styles.cardActive]}>
                <View style={styles.topRow}>
                  <Text style={styles.flag}>{item.flag}</Text>
                  {isSelected ? (
                    <Check size={16} color={colors.invertedText} strokeWidth={2.8} />
                  ) : (
                    <Text style={styles.symbol}>{item.symbol}</Text>
                  )}
                </View>
                <Text style={[styles.code, isSelected && styles.textActive]}>
                  {item.code}
                </Text>
                <Text numberOfLines={1} style={[styles.name, isSelected && styles.subActive]}>
                  {item.name}
                </Text>
              </TactilePressable>
            );
          })}
        </ScrollView>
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
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      paddingHorizontal: spacing.md,
      minHeight: 46,
    },
    searchInput: {
      flex: 1,
      fontFamily: fontFamily.medium,
      fontSize: 15,
      color: colors.text,
    },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      paddingBottom: spacing.xl,
    },
    card: {
      width: '48.5%',
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      borderCurve: 'continuous',
      padding: spacing.md,
      gap: 4,
    },
    cardActive: {
      backgroundColor: colors.invertedBg,
      borderColor: colors.invertedBg,
    },
    topRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 4,
    },
    flag: {
      fontSize: 22,
    },
    symbol: {
      fontFamily: fontFamily.bold,
      fontSize: 14,
      color: colors.textMuted,
    },
    code: {
      fontFamily: fontFamily.bold,
      fontSize: 16,
      color: colors.text,
    },
    name: {
      fontFamily: fontFamily.regular,
      fontSize: 12,
      color: colors.textMuted,
    },
    textActive: {
      color: colors.invertedText,
    },
    subActive: {
      color: colors.invertedText,
      opacity: 0.72,
    },
  });
