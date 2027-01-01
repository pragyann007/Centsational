import { Search, X } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TactilePressable } from '@/components/tactile-pressable';
import { TransactionRow } from '@/components/transaction-row';
import { useAppStore } from '@/store/app-store';
import { type AppColors, fontFamily, radius, spacing } from '@/theme';
import { useAppTheme, useThemedStyles } from '@/theme/use-app-theme';
import type { CategoryId, Transaction, TransactionType } from '@/types/finance';
import { formatMinorUnits, parseMajorToMinor } from '@/utils/money';

interface SearchSheetProps {
  visible: boolean;
  onClose: () => void;
  onEdit: (tx: Transaction) => void;
}

export function SearchSheet({ visible, onClose, onEdit }: SearchSheetProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { state, deleteTransaction, duplicateTransaction } = useAppStore();

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TransactionType | 'all'>('all');
  const [walletFilter, setWalletFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<CategoryId | 'all'>('all');
  const [dateFilter, setDateFilter] = useState<'all' | '7d' | '30d'>('all');
  const [cutoffMs, setCutoffMs] = useState<number>(0);
  const [minAmountStr, setMinAmountStr] = useState('');

  const selectDateFilter = useCallback(
    (next: 'all' | '7d' | '30d') => {
      const resolved = dateFilter === next ? 'all' : next;
      setDateFilter(resolved);
      if (resolved === '7d') {
        setCutoffMs(Date.now() - 7 * 24 * 60 * 60 * 1000);
      } else if (resolved === '30d') {
        setCutoffMs(Date.now() - 30 * 24 * 60 * 60 * 1000);
      } else {
        setCutoffMs(0);
      }
    },
    [dateFilter]
  );

  const walletNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const w of state.wallets) {
      map[w.id] = w.name;
    }
    return map;
  }, [state.wallets]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const minMinor = minAmountStr ? parseMajorToMinor(minAmountStr, state.currencyCode) : 0;

    return state.transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (
        walletFilter !== 'all' &&
        tx.walletId !== walletFilter &&
        tx.destinationWalletId !== walletFilter
      ) {
        return false;
      }
      if (categoryFilter !== 'all' && tx.categoryId !== categoryFilter) return false;
      if (cutoffMs > 0 && new Date(tx.createdAt).getTime() < cutoffMs) return false;
      if (minMinor > 0 && tx.amountMinor < minMinor) return false;

      if (q) {
        const catLabel =
          state.categories.find((c) => c.id === tx.categoryId)?.label.toLowerCase() ?? '';
        const noteMatch = tx.note.toLowerCase().includes(q);
        const tagMatch = (tx.tags ?? []).some((t) => `#${t}`.includes(q) || t.includes(q));
        const catMatch = catLabel.includes(q);
        if (!noteMatch && !tagMatch && !catMatch) return false;
      }
      return true;
    });
  }, [
    categoryFilter,
    cutoffMs,
    minAmountStr,
    query,
    state.categories,
    state.currencyCode,
    state.transactions,
    typeFilter,
    walletFilter,
  ]);

  const runningTotalMinor = useMemo(
    () =>
      filtered.reduce((sum, tx) => {
        if (tx.type === 'transfer') return sum;
        return sum + (tx.type === 'income' ? tx.amountMinor : -tx.amountMinor);
      }, 0),
    [filtered]
  );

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
        {/* Search Header */}
        <View style={styles.headerRow}>
          <View style={styles.searchBox}>
            <Search size={17} color={colors.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search note, #tag, or category..."
              placeholderTextColor={colors.textSubtle}
              style={styles.searchInput}
              autoFocus
            />
          </View>
          <TactilePressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
            <X size={20} color={colors.text} />
          </TactilePressable>
        </View>

        {/* Compact Filter Chips */}
        <View style={styles.filtersBlock}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}>
            {(['all', 'expense', 'income', 'transfer'] as const).map((t) => {
              const active = typeFilter === t;
              return (
                <TactilePressable
                  key={t}
                  onPress={() => setTypeFilter(t)}
                  style={[styles.chip, active && styles.chipActive]}>
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {t === 'all' ? 'All' : t === 'expense' ? 'Spend' : t === 'income' ? 'Income' : 'Transfer'}
                  </Text>
                </TactilePressable>
              );
            })}

            {(['all', '7d', '30d'] as const).map((d) => {
              if (d === 'all') return null;
              const active = dateFilter === d;
              return (
                <TactilePressable
                  key={d}
                  onPress={() => selectDateFilter(d)}
                  style={[styles.chip, active && styles.chipActive]}>
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {d === '7d' ? 'Last 7d' : 'Last 30d'}
                  </Text>
                </TactilePressable>
              );
            })}
          </ScrollView>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}>
            <TactilePressable
              onPress={() => setWalletFilter('all')}
              style={[styles.chip, walletFilter === 'all' && styles.chipActive]}>
              <Text style={[styles.chipText, walletFilter === 'all' && styles.chipTextActive]}>
                All Accounts
              </Text>
            </TactilePressable>
            {state.wallets.map((w) => {
              const active = walletFilter === w.id;
              return (
                <TactilePressable
                  key={w.id}
                  onPress={() => setWalletFilter(active ? 'all' : w.id)}
                  style={[styles.chip, active && styles.chipActive]}>
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{w.name}</Text>
                </TactilePressable>
              );
            })}
            {state.categories.slice(0, 6).map((c) => {
              const active = categoryFilter === c.id;
              return (
                <TactilePressable
                  key={c.id}
                  onPress={() => setCategoryFilter(active ? 'all' : c.id)}
                  style={[styles.chip, active && styles.chipActive]}>
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{c.label}</Text>
                </TactilePressable>
              );
            })}
          </ScrollView>

          <View style={styles.summaryRow}>
            <TextInput
              value={minAmountStr}
              onChangeText={(t) => setMinAmountStr(t.replace(/[^0-9.]/g, ''))}
              keyboardType="decimal-pad"
              placeholder="Min amount"
              placeholderTextColor={colors.textSubtle}
              style={styles.minInput}
            />

            <View style={styles.totalPill}>
              <Text style={styles.totalPillText} selectable>
                {filtered.length} matched •{' '}
                {formatMinorUnits(runningTotalMinor, state.currencyCode, {
                  showSign: true,
                  hidden: state.hideAmounts,
                  omitDecimalsIfZero: true,
                })}
              </Text>
            </View>
          </View>
        </View>

        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>No matching entries</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.rowWrap}>
              <TransactionRow
                transaction={item}
                currencyCode={state.currencyCode}
                walletName={walletNameMap[item.walletId] ?? 'Wallet'}
                destWalletName={
                  item.destinationWalletId ? walletNameMap[item.destinationWalletId] : undefined
                }
                categories={state.categories}
                hideAmounts={state.hideAmounts}
                onEdit={(tx) => {
                  onClose();
                  onEdit(tx);
                }}
                onDelete={deleteTransaction}
                onDuplicate={duplicateTransaction}
              />
            </View>
          )}
        />
      </View>
    </Modal>
  );
}

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.black,
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  searchBox: {
    flex: 1,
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
  filtersBlock: {
    gap: spacing.xs,
  },
  chipRow: {
    gap: spacing.xs,
    paddingVertical: 2,
  },
  chip: {
    minHeight: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.invertedBg,
    borderColor: colors.invertedBg,
  },
  chipText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.textMuted,
  },
  chipTextActive: {
    fontFamily: fontFamily.bold,
    color: colors.invertedText,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginTop: 4,
  },
  minInput: {
    width: 112,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    minHeight: 36,
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.text,
  },
  totalPill: {
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    minHeight: 36,
    justifyContent: 'center',
  },
  totalPillText: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    color: colors.text,
  },
  listContent: {
    paddingBottom: spacing.xxl,
  },
  rowWrap: {
    marginBottom: spacing.sm,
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
});
