import { router } from 'expo-router';
import {
  Check,
  Download,
  Eye,
  EyeOff,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react-native';
import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WalletIcon } from '@/components/category-icon';
import { TactilePressable } from '@/components/tactile-pressable';
import { useAppStore } from '@/store/app-store';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';
import { CURRENCIES, formatMinorUnits, parseMajorToMinor } from '@/utils/money';

export function MoreScreen() {
  const insets = useSafeAreaInsets();
  const {
    state,
    toggleHideAmounts,
    setCurrency,
    addWallet,
    addLendBorrow,
    toggleLendBorrowSettled,
    resetAllData,
  } = useAppStore();

  const [addingWallet, setAddingWallet] = useState(false);
  const [walletName, setWalletName] = useState('');
  const [walletBalance, setWalletBalance] = useState('');

  const [addingLedger, setAddingLedger] = useState(false);
  const [person, setPerson] = useState('');
  const [ledgerAmount, setLedgerAmount] = useState('');
  const [ledgerDir, setLedgerDir] = useState<'lent' | 'borrowed'>('lent');

  const handleAddWallet = () => {
    if (!walletName.trim()) return;
    addWallet({
      name: walletName.trim(),
      type: 'card',
      balanceMinor: parseMajorToMinor(walletBalance || '0', state.currencyCode),
    });
    setWalletName('');
    setWalletBalance('');
    setAddingWallet(false);
  };

  const handleAddLedger = () => {
    const minor = parseMajorToMinor(ledgerAmount, state.currencyCode);
    if (!person.trim() || minor <= 0) return;
    addLendBorrow({
      person: person.trim(),
      direction: ledgerDir,
      amountMinor: minor,
      note: '',
    });
    setPerson('');
    setLedgerAmount('');
    setAddingLedger(false);
  };

  const handleExport = async () => {
    try {
      await Share.share({
        title: 'Centsational Backup',
        message: JSON.stringify(state, null, 2),
      });
    } catch {
      Alert.alert('Export ready', 'Could not open share sheet on this device.');
    }
  };

  const handleCycleCurrency = () => {
    const idx = CURRENCIES.findIndex((c) => c.code === state.currencyCode);
    const next = CURRENCIES[(idx + 1) % CURRENCIES.length];
    setCurrency(next.code);
  };

  const handleReset = () => {
    Alert.alert(
      'Reset all local data?',
      'This wipes your wallets, transactions, and budgets from this device.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: () => {
            resetAllData();
            router.replace('/onboarding');
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.md, paddingBottom: spacing.xxxl },
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}>
      <View>
        <Text style={styles.title}>More</Text>
        <Text style={styles.subtitle}>Wallets, IOUs, and local backups</Text>
      </View>

      {/* Wallets */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.eyebrow}>WALLETS</Text>
          <TactilePressable
            onPress={() => setAddingWallet((v) => !v)}
            hitSlop={8}
            style={styles.pillBtn}>
            <Plus size={13} color={colors.invertedText} strokeWidth={2.5} />
            <Text style={styles.pillBtnText}>{addingWallet ? 'Close' : 'Add'}</Text>
          </TactilePressable>
        </View>

        {addingWallet && (
          <View style={styles.card}>
            <TextInput
              value={walletName}
              onChangeText={setWalletName}
              placeholder="Wallet name (e.g. Side Stash)"
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
            />
            <View style={styles.inlineRow}>
              <TextInput
                value={walletBalance}
                onChangeText={(t) => setWalletBalance(t.replace(/[^0-9.]/g, ''))}
                keyboardType="decimal-pad"
                placeholder="Starting balance"
                placeholderTextColor={colors.textSubtle}
                style={[styles.input, styles.flex]}
              />
              <TactilePressable onPress={handleAddWallet} style={styles.confirmBtn}>
                <Check size={18} color={colors.invertedText} strokeWidth={2.5} />
              </TactilePressable>
            </View>
          </View>
        )}

        <View style={styles.card}>
          {state.wallets.map((w, idx) => (
            <View
              key={w.id}
              style={[styles.rowItem, idx > 0 && styles.rowDivider]}>
              <View style={styles.rowLeft}>
                <View style={styles.iconBox}>
                  <WalletIcon type={w.type} size={16} color={colors.text} />
                </View>
                <Text style={styles.rowTitle}>{w.name}</Text>
              </View>
              <Text style={styles.rowAmount} selectable>
                {formatMinorUnits(w.balanceMinor, state.currencyCode, {
                  hidden: state.hideAmounts,
                })}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* Lend / Borrow Ledger */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.eyebrow}>LEND / BORROW LEDGER</Text>
          <TactilePressable
            onPress={() => setAddingLedger((v) => !v)}
            hitSlop={8}
            style={styles.pillBtn}>
            <Plus size={13} color={colors.invertedText} strokeWidth={2.5} />
            <Text style={styles.pillBtnText}>{addingLedger ? 'Close' : 'Add IOU'}</Text>
          </TactilePressable>
        </View>

        {addingLedger && (
          <View style={styles.card}>
            <View style={styles.dirRow}>
              {(['lent', 'borrowed'] as const).map((dir) => {
                const active = ledgerDir === dir;
                return (
                  <TactilePressable
                    key={dir}
                    onPress={() => setLedgerDir(dir)}
                    style={[styles.dirChip, active && styles.dirChipActive]}>
                    <Text style={[styles.dirText, active && styles.dirTextActive]}>
                      {dir === 'lent' ? 'They owe me' : 'I owe them'}
                    </Text>
                  </TactilePressable>
                );
              })}
            </View>
            <TextInput
              value={person}
              onChangeText={setPerson}
              placeholder="Name (e.g. Aarav)"
              placeholderTextColor={colors.textSubtle}
              style={styles.input}
            />
            <View style={styles.inlineRow}>
              <TextInput
                value={ledgerAmount}
                onChangeText={(t) => setLedgerAmount(t.replace(/[^0-9.]/g, ''))}
                keyboardType="decimal-pad"
                placeholder="Amount"
                placeholderTextColor={colors.textSubtle}
                style={[styles.input, styles.flex]}
              />
              <TactilePressable onPress={handleAddLedger} style={styles.confirmBtn}>
                <Check size={18} color={colors.invertedText} strokeWidth={2.5} />
              </TactilePressable>
            </View>
          </View>
        )}

        <View style={styles.card}>
          {state.lendBorrow.length === 0 ? (
            <Text style={styles.emptyText}>
              No open IOUs. Keep track of split dinners or borrowed cash here.
            </Text>
          ) : (
            state.lendBorrow.map((entry, idx) => (
              <TactilePressable
                key={entry.id}
                onPress={() => toggleLendBorrowSettled(entry.id)}
                style={[styles.rowItem, idx > 0 && styles.rowDivider]}>
                <View>
                  <Text
                    style={[
                      styles.rowTitle,
                      entry.settled && styles.settledText,
                    ]}>
                    {entry.person}
                  </Text>
                  <Text style={styles.rowSub}>
                    {entry.direction === 'lent' ? 'Owes you' : 'You owe'} •{' '}
                    {entry.settled ? 'Settled' : 'Tap to settle'}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.rowAmount,
                    entry.direction === 'lent' && { color: colors.positive },
                    entry.settled && styles.settledText,
                  ]}>
                  {formatMinorUnits(entry.amountMinor, state.currencyCode, {
                    hidden: state.hideAmounts,
                    omitDecimalsIfZero: true,
                  })}
                </Text>
              </TactilePressable>
            ))
          )}
        </View>
      </View>

      {/* Settings & Backup */}
      <View style={styles.sectionBlock}>
        <Text style={styles.eyebrow}>SETTINGS</Text>
        <View style={styles.card}>
          <View style={styles.rowItem}>
            <View style={styles.rowLeft}>
              {state.hideAmounts ? (
                <EyeOff size={18} color={colors.text} strokeWidth={2} />
              ) : (
                <Eye size={18} color={colors.text} strokeWidth={2} />
              )}
              <Text style={styles.rowTitle}>Hide Amounts</Text>
            </View>
            <Switch
              value={state.hideAmounts}
              onValueChange={toggleHideAmounts}
              trackColor={{ false: colors.borderStrong, true: colors.invertedBg }}
              thumbColor={state.hideAmounts ? colors.invertedText : colors.text}
            />
          </View>

          <TactilePressable
            onPress={handleCycleCurrency}
            style={[styles.rowItem, styles.rowDivider]}>
            <View style={styles.rowLeft}>
              <RefreshCw size={18} color={colors.text} strokeWidth={2} />
              <Text style={styles.rowTitle}>Currency</Text>
            </View>
            <Text style={styles.currencyBadge}>{state.currencyCode}</Text>
          </TactilePressable>

          <TactilePressable
            onPress={handleExport}
            style={[styles.rowItem, styles.rowDivider]}>
            <View style={styles.rowLeft}>
              <Download size={18} color={colors.text} strokeWidth={2} />
              <Text style={styles.rowTitle}>Export JSON Backup</Text>
            </View>
            <Text style={styles.rowSub}>Offline</Text>
          </TactilePressable>

          <TactilePressable
            onPress={handleReset}
            style={[styles.rowItem, styles.rowDivider]}>
            <View style={styles.rowLeft}>
              <Trash2 size={18} color={colors.danger} strokeWidth={2} />
              <Text style={[styles.rowTitle, { color: colors.danger }]}>Reset Local Data</Text>
            </View>
          </TactilePressable>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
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
  sectionBlock: {
    gap: spacing.sm,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eyebrow: {
    ...typography.micro,
    letterSpacing: 0.9,
  },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
  },
  pillBtnText: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    color: colors.invertedText,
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
  rowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingVertical: 4,
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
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
    fontSize: 15,
    fontVariant: ['tabular-nums'],
    color: colors.text,
  },
  settledText: {
    textDecorationLine: 'line-through',
    color: colors.textSubtle,
  },
  currencyBadge: {
    fontFamily: fontFamily.bold,
    fontSize: 13,
    color: colors.invertedText,
    backgroundColor: colors.invertedBg,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  emptyText: {
    ...typography.body,
    color: colors.textMuted,
    paddingVertical: spacing.xs,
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
  inlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  confirmBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.invertedBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dirRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  dirChip: {
    flex: 1,
    minHeight: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.black,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dirChipActive: {
    backgroundColor: colors.invertedBg,
    borderColor: colors.invertedBg,
  },
  dirText: {
    fontFamily: fontFamily.semibold,
    fontSize: 13,
    color: colors.textMuted,
  },
  dirTextActive: {
    color: colors.invertedText,
  },
});
