import { X } from 'lucide-react-native';
import React, { useState } from 'react';
import { Modal, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WalletIcon } from '@/components/category-icon';
import { TactilePressable } from '@/components/tactile-pressable';
import { useAppStore } from '@/store/app-store';
import { type AppColors, type AppTypography, fontFamily, radius, spacing } from '@/theme';
import { useAppTheme, useThemedStyles } from '@/theme/use-app-theme';
import type { Wallet } from '@/types/finance';
import { formatMinorUnits, minorToInputString, parseMajorToMinor } from '@/utils/money';

interface AccountDetailSheetProps {
  wallet: Wallet | null;
  onClose: () => void;
}

function AccountDetailForm({ wallet, onClose }: { wallet: Wallet; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { state, updateWallet } = useAppStore();

  const [name, setName] = useState(wallet.name);
  const [balanceStr, setBalanceStr] = useState(
    minorToInputString(wallet.balanceMinor, state.currencyCode)
  );
  const [limitStr, setLimitStr] = useState(
    wallet.creditLimitMinor
      ? minorToInputString(wallet.creditLimitMinor, state.currencyCode)
      : ''
  );
  const [statementDay, setStatementDay] = useState(
    wallet.statementDay ? String(wallet.statementDay) : ''
  );
  const [dueDay, setDueDay] = useState(wallet.dueDay ? String(wallet.dueDay) : '');
  const [nameError, setNameError] = useState(false);

  const isLiability = wallet.type === 'card' || wallet.type === 'loan';

  const handleSave = () => {
    if (!name.trim()) {
      setNameError(true);
      return;
    }
    const nextBalance = parseMajorToMinor(balanceStr || '0', state.currencyCode);
    const nextLimit = limitStr ? parseMajorToMinor(limitStr, state.currencyCode) : undefined;
    const stmt = parseInt(statementDay, 10);
    const due = parseInt(dueDay, 10);

    updateWallet({
      ...wallet,
      name: name.trim() || wallet.name,
      balanceMinor: nextBalance,
      creditLimitMinor: nextLimit && nextLimit > 0 ? nextLimit : undefined,
      statementDay: stmt >= 1 && stmt <= 31 ? stmt : undefined,
      dueDay: due >= 1 && due <= 31 ? due : undefined,
    });
    onClose();
  };

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: process.env.EXPO_OS === 'ios' ? spacing.lg : insets.top + spacing.md,
          paddingBottom: insets.bottom + spacing.lg,
        },
      ]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={styles.iconBox}>
            <WalletIcon type={wallet.type} size={18} color={colors.text} />
          </View>
          <View>
            <Text style={styles.title}>{wallet.name}</Text>
            <Text style={styles.subtitle}>
              {wallet.type.toUpperCase()} • {isLiability ? 'LIABILITY' : 'ASSET'}
            </Text>
          </View>
        </View>

        <TactilePressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
          <X size={20} color={colors.text} />
        </TactilePressable>
      </View>

      <View style={styles.balanceCard}>
        <Text style={styles.eyebrow}>
          {wallet.type === 'loan' ? 'OUTSTANDING BALANCE' : 'CURRENT BALANCE'}
        </Text>
        <Text style={styles.balanceText} selectable>
          {formatMinorUnits(wallet.balanceMinor, state.currencyCode, {
            hidden: state.hideAmounts,
          })}
        </Text>
      </View>

      <View style={styles.form}>
        <View style={styles.field}>
          <Text style={styles.label}>Account Name</Text>
          <TextInput
            value={name}
            onChangeText={(t) => {
              setName(t);
              if (nameError && t.trim()) setNameError(false);
            }}
            style={[styles.input, nameError && styles.inputError]}
            placeholderTextColor={colors.textSubtle}
          />
          {nameError && (
            <Text style={styles.errorText}>Write something before submitting.</Text>
          )}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Balance ({state.currencyCode})</Text>
          <TextInput
            value={balanceStr}
            onChangeText={(t) => setBalanceStr(t.replace(/[^0-9.]/g, ''))}
            keyboardType="decimal-pad"
            style={styles.input}
            placeholder="0"
            placeholderTextColor={colors.textSubtle}
          />
        </View>

        {wallet.type === 'card' && (
          <>
            <View style={styles.field}>
              <Text style={styles.label}>Credit Limit (optional)</Text>
              <TextInput
                value={limitStr}
                onChangeText={(t) => setLimitStr(t.replace(/[^0-9.]/g, ''))}
                keyboardType="decimal-pad"
                style={styles.input}
                placeholder="e.g. 100000"
                placeholderTextColor={colors.textSubtle}
              />
            </View>

            <View style={styles.rowFields}>
              <View style={[styles.field, styles.flex]}>
                <Text style={styles.label}>Statement Day</Text>
                <TextInput
                  value={statementDay}
                  onChangeText={(t) => setStatementDay(t.replace(/[^0-9]/g, ''))}
                  keyboardType="number-pad"
                  style={styles.input}
                  placeholder="1 - 31"
                  placeholderTextColor={colors.textSubtle}
                  maxLength={2}
                />
              </View>

              <View style={[styles.field, styles.flex]}>
                <Text style={styles.label}>Due Day</Text>
                <TextInput
                  value={dueDay}
                  onChangeText={(t) => setDueDay(t.replace(/[^0-9]/g, ''))}
                  keyboardType="number-pad"
                  style={styles.input}
                  placeholder="1 - 31"
                  placeholderTextColor={colors.textSubtle}
                  maxLength={2}
                />
              </View>
            </View>
          </>
        )}
      </View>

      <TactilePressable onPress={handleSave} style={styles.saveBtn}>
        <Text style={styles.saveBtnText}>Save Account</Text>
      </TactilePressable>
    </View>
  );
}

export function AccountDetailSheet({ wallet, onClose }: AccountDetailSheetProps) {
  return (
    <Modal
      visible={Boolean(wallet)}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}>
      {wallet ? <AccountDetailForm key={wallet.id} wallet={wallet} onClose={onClose} /> : null}
    </Modal>
  );
}

const createStyles = (colors: AppColors, typography: AppTypography) =>
  StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.black,
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    ...typography.h2,
  },
  subtitle: {
    fontFamily: fontFamily.semibold,
    fontSize: 11,
    letterSpacing: 0.7,
    color: colors.textMuted,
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
  balanceCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: 4,
  },
  eyebrow: {
    ...typography.micro,
    letterSpacing: 0.9,
  },
  balanceText: {
    ...typography.amountLg,
  },
  form: {
    gap: spacing.md,
  },
  field: {
    gap: 6,
  },
  rowFields: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  label: {
    fontFamily: fontFamily.medium,
    fontSize: 13,
    color: colors.textMuted,
  },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 46,
    fontFamily: fontFamily.semibold,
    fontSize: 15,
    color: colors.text,
  },
  saveBtn: {
    marginTop: 'auto',
    minHeight: 54,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontFamily: fontFamily.bold,
    fontSize: 16,
    color: colors.invertedText,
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
