import { Image } from 'expo-image';
import { router } from 'expo-router';
import {
  ArrowLeft,
  Bell,
  Calendar,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FolderCog,
  HelpCircle,
  Mail,
  Moon,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trash2,
  X,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountDetailSheet } from '@/components/account-detail-sheet';
import { WalletIcon } from '@/components/category-icon';
import { CategoryManagerSheet } from '@/components/category-manager-sheet';
import { CurrencyPickerModal } from '@/components/currency-picker-modal';
import { DatePickerModal } from '@/components/date-picker-modal';
import { ExportSheet } from '@/components/export-sheet';
import { RecurringSheet } from '@/components/recurring-sheet';
import { TactilePressable } from '@/components/tactile-pressable';
import { TrashBinSheet } from '@/components/trash-bin-sheet';
import { TrustHelpSheet } from '@/components/trust-help-sheet';
import { WALLET_TEMPLATES } from '@/constants/categories';
import { useAppStore } from '@/store/app-store';
import { type AppColors, type AppTypography, fontFamily, radius, spacing } from '@/theme';
import { useAppTheme, useThemedStyles } from '@/theme/use-app-theme';
import type { Wallet, WalletType } from '@/types/finance';
import { formatMinorUnits, parseMajorToMinor } from '@/utils/money';
import { formatReminderTime, syncSmartDailyReminder } from '@/utils/reminders';

export function MoreScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark, toggleThemeMode } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const {
    state,
    toggleHideAmounts,
    toggleReminders,
    setReminderTime,
    setCurrency,
    addWallet,
    addLendBorrow,
    recordDebtRepayment,
    toggleLendBorrowSettled,
    resetAllData,
  } = useAppStore();

  const [addingWallet, setAddingWallet] = useState(false);
  const [walletName, setWalletName] = useState('');
  const [walletType, setWalletType] = useState<WalletType>('bank');
  const [walletBalance, setWalletBalance] = useState('');
  const [walletError, setWalletError] = useState(false);
  const [selectedWallet, setSelectedWallet] = useState<Wallet | null>(null);

  const [addingLedger, setAddingLedger] = useState(false);
  const [person, setPerson] = useState('');
  const [ledgerAmount, setLedgerAmount] = useState('');
  const [ledgerDueDate, setLedgerDueDate] = useState('');
  const [ledgerDir, setLedgerDir] = useState<'lent' | 'borrowed'>('lent');
  const [ledgerError, setLedgerError] = useState<{ person?: boolean; amount?: boolean } | null>(null);
  const [repayingId, setRepayingId] = useState<string | null>(null);
  const [repayAmount, setRepayAmount] = useState('');
  const [repayError, setRepayError] = useState(false);

  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [trashOpen, setTrashOpen] = useState(false);
  const [recurringOpen, setRecurringOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [trustHelpOpen, setTrustHelpOpen] = useState(false);
  const [currencyPickerOpen, setCurrencyPickerOpen] = useState(false);
  const [dueDatePickerOpen, setDueDatePickerOpen] = useState(false);
  const [reminderPickerOpen, setReminderPickerOpen] = useState(false);
  const [draftHour, setDraftHour] = useState(state.reminderHour);
  const [draftMinute, setDraftMinute] = useState(state.reminderMinute);

  const { assets, liabilities } = useMemo(() => {
    const assetList: Wallet[] = [];
    const liabList: Wallet[] = [];
    for (const w of state.wallets) {
      if (w.type === 'card' || w.type === 'loan') {
        liabList.push(w);
      } else {
        assetList.push(w);
      }
    }
    return { assets: assetList, liabilities: liabList };
  }, [state.wallets]);

  const handleAddWallet = () => {
    if (!walletName.trim()) {
      setWalletError(true);
      return;
    }
    addWallet({
      name: walletName.trim(),
      type: walletType,
      balanceMinor: parseMajorToMinor(walletBalance || '0', state.currencyCode),
    });
    setWalletName('');
    setWalletBalance('');
    setWalletError(false);
    setAddingWallet(false);
  };

  const handleAddLedger = () => {
    const minor = parseMajorToMinor(ledgerAmount, state.currencyCode);
    const missingPerson = !person.trim();
    const missingAmount = !ledgerAmount.trim() || minor <= 0;
    if (missingPerson || missingAmount) {
      setLedgerError({ person: missingPerson, amount: missingAmount });
      return;
    }
    addLendBorrow({
      person: person.trim(),
      direction: ledgerDir,
      amountMinor: minor,
      dueDate: ledgerDueDate.trim() || undefined,
      note: '',
    });
    setPerson('');
    setLedgerAmount('');
    setLedgerDueDate('');
    setLedgerError(null);
    setAddingLedger(false);
  };

  const handleRecordRepayment = (id: string) => {
    const minor = parseMajorToMinor(repayAmount, state.currencyCode);
    if (!repayAmount.trim() || minor <= 0) {
      setRepayError(true);
      return;
    }
    recordDebtRepayment(id, minor);
    setRepayingId(null);
    setRepayAmount('');
    setRepayError(false);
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

  const handleOpenLink = (url: string) => {
    Linking.openURL(url).catch(() => {
      Alert.alert('Could not open link', url);
    });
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
      <View style={styles.brandHeader}>
        {router.canGoBack() && (
          <TactilePressable
            onPress={() => router.back()}
            hitSlop={8}
            accessibilityLabel="Go back"
            style={styles.backBtn}>
            <ArrowLeft size={20} color={colors.text} strokeWidth={2.2} />
          </TactilePressable>
        )}
        <View style={styles.brandHeaderIconWrap}>
          <Image
            source={require('@/images/app-icon-logo-icon-transparent-white.png')}
            style={styles.brandHeaderIcon}
            contentFit="contain"
            cachePolicy="memory-disk"
          />
        </View>
        <View style={styles.flex}>
          <Text style={styles.title}>More</Text>
          <Text style={styles.subtitle}>Accounts, IOUs, categories &amp; local backup</Text>
        </View>
      </View>

      {/* Accounts (Assets + Liabilities) */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeaderRow}>
          <Text style={styles.eyebrow}>ACCOUNTS</Text>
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
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.typeStrip}>
              {WALLET_TEMPLATES.map((tpl) => {
                const active = walletType === tpl.type;
                return (
                  <TactilePressable
                    key={tpl.type}
                    onPress={() => setWalletType(tpl.type)}
                    style={[styles.typePill, active && styles.typePillActive]}>
                    <Text style={[styles.typePillText, active && styles.typePillTextActive]}>
                      {tpl.label}
                    </Text>
                  </TactilePressable>
                );
              })}
            </ScrollView>

            <TextInput
              value={walletName}
              onChangeText={(t) => {
                setWalletName(t);
                if (walletError && t.trim()) setWalletError(false);
              }}
              placeholder="Account name (e.g. Digital Wallet, Visa)"
              placeholderTextColor={colors.textSubtle}
              style={[styles.input, walletError && styles.inputError]}
            />
            {walletError && (
              <Text style={styles.errorText}>Write something before submitting.</Text>
            )}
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
          {assets.map((w, idx) => (
            <TactilePressable
              key={w.id}
              onPress={() => setSelectedWallet(w)}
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
            </TactilePressable>
          ))}

          {liabilities.length > 0 && (
            <>
              <Text style={styles.subGroupLabel}>CARDS &amp; LOANS</Text>
              {liabilities.map((w) => (
                <TactilePressable
                  key={w.id}
                  onPress={() => setSelectedWallet(w)}
                  style={[styles.rowItem, styles.rowDivider]}>
                  <View style={styles.rowLeft}>
                    <View style={styles.iconBox}>
                      <WalletIcon type={w.type} size={16} color={colors.text} />
                    </View>
                    <View>
                      <Text style={styles.rowTitle}>{w.name}</Text>
                      {w.dueDay && (
                        <Text style={styles.rowSub}>Due day {w.dueDay}</Text>
                      )}
                    </View>
                  </View>
                  <Text style={styles.rowAmount} selectable>
                    {formatMinorUnits(w.balanceMinor, state.currencyCode, {
                      hidden: state.hideAmounts,
                    })}
                  </Text>
                </TactilePressable>
              ))}
            </>
          )}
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
              onChangeText={(t) => {
                setPerson(t);
                if (ledgerError?.person && t.trim()) {
                  setLedgerError((prev) => (prev ? { ...prev, person: false } : null));
                }
              }}
              placeholder="Name (e.g. Aarav)"
              placeholderTextColor={colors.textSubtle}
              style={[styles.input, ledgerError?.person && styles.inputError]}
            />
            <TactilePressable
              onPress={() => setDueDatePickerOpen(true)}
              style={styles.datePickerRow}>
              <Calendar size={17} color={colors.textMuted} strokeWidth={2} />
              <Text
                style={[
                  styles.datePickerText,
                  !ledgerDueDate && { color: colors.textSubtle },
                ]}>
                {ledgerDueDate ? `Due ${ledgerDueDate}` : 'Pick due date (optional)'}
              </Text>
            </TactilePressable>
            <View style={styles.inlineRow}>
              <TextInput
                value={ledgerAmount}
                onChangeText={(t) => {
                  const clean = t.replace(/[^0-9.]/g, '');
                  setLedgerAmount(clean);
                  if (ledgerError?.amount && clean.trim()) {
                    setLedgerError((prev) => (prev ? { ...prev, amount: false } : null));
                  }
                }}
                keyboardType="decimal-pad"
                placeholder="Amount"
                placeholderTextColor={colors.textSubtle}
                style={[styles.input, styles.flex, ledgerError?.amount && styles.inputError]}
              />
              <TactilePressable onPress={handleAddLedger} style={styles.confirmBtn}>
                <Check size={18} color={colors.invertedText} strokeWidth={2.5} />
              </TactilePressable>
            </View>
            {(ledgerError?.person || ledgerError?.amount) && (
              <Text style={styles.errorText}>Write something before submitting.</Text>
            )}
          </View>
        )}

        <View style={styles.card}>
          {state.lendBorrow.length === 0 ? (
            <Text style={styles.emptyText}>
              No open IOUs. Keep track of split dinners or borrowed cash here.
            </Text>
          ) : (
            state.lendBorrow.map((entry, idx) => {
              const remainingMinor = Math.max(0, entry.amountMinor - entry.paidMinor);
              const isRepaying = repayingId === entry.id;
              return (
                <View key={entry.id} style={[idx > 0 && styles.rowDivider]}>
                  <TactilePressable
                    onPress={() => {
                      if (entry.settled) {
                        toggleLendBorrowSettled(entry.id);
                      } else {
                        setRepayingId(isRepaying ? null : entry.id);
                        setRepayAmount('');
                      }
                    }}
                    style={styles.rowItem}>
                    <View style={styles.flex}>
                      <Text
                        style={[
                          styles.rowTitle,
                          entry.settled && styles.settledText,
                        ]}>
                        {entry.person}
                      </Text>
                      <Text
                        style={[
                          styles.rowSub,
                          !entry.settled && {
                            color: entry.direction === 'lent' ? colors.positive : colors.danger,
                            fontFamily: fontFamily.semibold,
                          },
                        ]}>
                        {entry.direction === 'lent' ? 'Owes you' : 'You owe'}
                        {entry.paidMinor > 0 && !entry.settled
                          ? ` • Paid ${formatMinorUnits(entry.paidMinor, state.currencyCode, {
                              hidden: state.hideAmounts,
                              omitDecimalsIfZero: true,
                            })}`
                          : ''}
                        {entry.dueDate ? ` • Due ${entry.dueDate}` : ''}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.rowAmount,
                        {
                          color: entry.direction === 'lent' ? colors.positive : colors.danger,
                        },
                        entry.settled && styles.settledText,
                      ]}>
                      {formatMinorUnits(remainingMinor, state.currencyCode, {
                        hidden: state.hideAmounts,
                        omitDecimalsIfZero: true,
                      })}
                    </Text>
                  </TactilePressable>

                  {isRepaying && (
                    <View style={styles.repayWrap}>
                      <View style={styles.inlineRow}>
                        <TextInput
                          value={repayAmount}
                          onChangeText={(t) => {
                            const clean = t.replace(/[^0-9.]/g, '');
                            setRepayAmount(clean);
                            if (repayError && clean.trim()) setRepayError(false);
                          }}
                          keyboardType="decimal-pad"
                          placeholder="Partial repayment"
                          placeholderTextColor={colors.textSubtle}
                          style={[styles.input, styles.flex, repayError && styles.inputError]}
                          autoFocus
                        />
                        <TactilePressable
                          onPress={() => handleRecordRepayment(entry.id)}
                          style={styles.confirmBtn}>
                          <Check size={16} color={colors.invertedText} strokeWidth={2.5} />
                        </TactilePressable>
                        <TactilePressable
                          onPress={() => {
                            toggleLendBorrowSettled(entry.id);
                            setRepayingId(null);
                            setRepayError(false);
                          }}
                          style={styles.settleAllBtn}>
                          <Text style={styles.settleAllText}>Settle</Text>
                        </TactilePressable>
                      </View>
                      {repayError && (
                        <Text style={styles.errorText}>Write something before submitting.</Text>
                      )}
                    </View>
                  )}
                </View>
              );
            })
          )}
        </View>
      </View>

      {/* Settings & Tools */}
      <View style={styles.sectionBlock}>
        <Text style={styles.eyebrow}>SETTINGS &amp; DATA</Text>
        <View style={styles.card}>
          <View style={styles.rowItem}>
            <View style={styles.rowLeft}>
              {isDark ? (
                <Moon size={18} color={colors.text} strokeWidth={2} />
              ) : (
                <Sun size={18} color={colors.text} strokeWidth={2} />
              )}
              <View>
                <Text style={styles.rowTitle}>Appearance</Text>
                <Text style={styles.rowSub}>{isDark ? 'Dark mode' : 'Light mode'}</Text>
              </View>
            </View>
            <Switch
              value={!isDark}
              onValueChange={toggleThemeMode}
              trackColor={{ false: colors.borderStrong, true: colors.invertedBg }}
              thumbColor={!isDark ? colors.invertedText : colors.text}
            />
          </View>

          <View style={[styles.rowItem, styles.rowDivider]}>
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

          <View style={[styles.rowItem, styles.rowDivider]}>
            <TactilePressable
              onPress={() => {
                setDraftHour(state.reminderHour);
                setDraftMinute(state.reminderMinute);
                setReminderPickerOpen(true);
              }}
              style={[styles.rowLeft, styles.flex]}>
              <Bell size={18} color={colors.text} strokeWidth={2} />
              <View style={styles.flex}>
                <Text style={styles.rowTitle}>Smart Daily Reminder</Text>
                <Text style={styles.rowSub}>
                  {formatReminderTime(state.reminderHour, state.reminderMinute)} • Tap to change
                </Text>
              </View>
            </TactilePressable>
            <Switch
              value={state.remindersEnabled}
              onValueChange={(next) => {
                toggleReminders();
                if (next) {
                  syncSmartDailyReminder({
                    enabled: true,
                    hasLoggedToday: false,
                    hour: state.reminderHour,
                    minute: state.reminderMinute,
                    requestPermission: true,
                  }).catch(() => {});
                }
              }}
              trackColor={{ false: colors.borderStrong, true: colors.invertedBg }}
              thumbColor={state.remindersEnabled ? colors.invertedText : colors.text}
            />
          </View>

          <TactilePressable
            onPress={() => setRecurringOpen(true)}
            style={[styles.rowItem, styles.rowDivider]}>
            <View style={styles.rowLeft}>
              <CalendarClock size={18} color={colors.text} strokeWidth={2} />
              <Text style={styles.rowTitle}>Recurring &amp; Bill Reminders</Text>
            </View>
            <Text style={styles.rowSub}>{state.recurringRules.length}</Text>
          </TactilePressable>

          <TactilePressable
            onPress={() => setCategoriesOpen(true)}
            style={[styles.rowItem, styles.rowDivider]}>
            <View style={styles.rowLeft}>
              <FolderCog size={18} color={colors.text} strokeWidth={2} />
              <Text style={styles.rowTitle}>Categories &amp; Sub-categories</Text>
            </View>
            <ChevronRight size={17} color={colors.textMuted} />
          </TactilePressable>

          <TactilePressable
            onPress={() => setCurrencyPickerOpen(true)}
            style={[styles.rowItem, styles.rowDivider]}>
            <View style={styles.rowLeft}>
              <RefreshCw size={18} color={colors.text} strokeWidth={2} />
              <Text style={styles.rowTitle}>Currency</Text>
            </View>
            <Text style={styles.currencyBadge}>{state.currencyCode}</Text>
          </TactilePressable>

          <TactilePressable
            onPress={() => setExportOpen(true)}
            style={[styles.rowItem, styles.rowDivider]}>
            <View style={styles.rowLeft}>
              <Download size={18} color={colors.text} strokeWidth={2} />
              <Text style={styles.rowTitle}>Export CSV / Excel / PDF</Text>
            </View>
            <ChevronRight size={17} color={colors.textMuted} />
          </TactilePressable>

          <TactilePressable
            onPress={handleExport}
            style={[styles.rowItem, styles.rowDivider]}>
            <View style={styles.rowLeft}>
              <Download size={18} color={colors.textMuted} strokeWidth={2} />
              <Text style={styles.rowTitle}>Export JSON Backup</Text>
            </View>
            <Text style={styles.rowSub}>Offline</Text>
          </TactilePressable>

          <TactilePressable
            onPress={() => router.push('/guide')}
            style={[styles.rowItem, styles.rowDivider]}>
            <View style={styles.rowLeft}>
              <HelpCircle size={18} color={colors.text} strokeWidth={2} />
              <Text style={styles.rowTitle}>How Centsational Works</Text>
            </View>
            <View style={styles.rowLeft}>
              <Text style={styles.rowSub}>Replay Tour</Text>
              <ChevronRight size={17} color={colors.textMuted} />
            </View>
          </TactilePressable>

          <TactilePressable
            onPress={() => setTrustHelpOpen(true)}
            style={[styles.rowItem, styles.rowDivider]}>
            <View style={styles.rowLeft}>
              <ShieldCheck size={18} color={colors.positive} strokeWidth={2} />
              <Text style={styles.rowTitle}>Trust, Privacy &amp; Help</Text>
            </View>
            <ChevronRight size={17} color={colors.textMuted} />
          </TactilePressable>

          <TactilePressable
            onPress={handleReset}
            style={[styles.rowItem, styles.rowDivider]}>
            <View style={styles.rowLeft}>
              <Trash2 size={18} color={colors.danger} strokeWidth={2} />
              <Text style={[styles.rowTitle, { color: colors.danger }]}>Reset Local Data</Text>
            </View>
          </TactilePressable>

          <TactilePressable
            onPress={() => setTrashOpen(true)}
            style={[styles.rowItem, styles.rowDivider]}>
            <View style={styles.rowLeft}>
              <Trash2 size={18} color={colors.danger} strokeWidth={2.2} />
              <Text style={[styles.rowTitle, { color: colors.danger }]}>Trash Bin (30d)</Text>
            </View>
            <Text style={[styles.rowSub, { color: colors.danger }]}>{state.trash.length}</Text>
          </TactilePressable>
        </View>
      </View>

      {/* About Us */}
      <View style={styles.sectionBlock}>
        <Text style={styles.eyebrow}>ABOUT US</Text>
        <View style={styles.card}>
          <Text style={styles.aboutStudioTitle}>Qortello</Text>
          <Text style={styles.aboutStudioBody}>
            Qortello is an independent product studio building fast, offline-first tools, starting
            with Centsational.
          </Text>

          <Text style={styles.subGroupLabel}>FOUNDERS</Text>

          <TactilePressable
            onPress={() => handleOpenLink('https://instagram.com/not_pragyann/')}
            style={styles.rowItem}>
            <View>
              <Text style={styles.rowTitle}>Pragyan Thapaliya</Text>
              <Text style={styles.rowSub}>@not_pragyann • Instagram</Text>
            </View>
            <ExternalLink size={16} color={colors.textMuted} />
          </TactilePressable>

          <TactilePressable
            onPress={() => handleOpenLink('https://www.instagram.com/utsav_bhatta_01/')}
            style={[styles.rowItem, styles.rowDivider]}>
            <View>
              <Text style={styles.rowTitle}>Utsav Bhatta</Text>
              <Text style={styles.rowSub}>@utsav_bhatta_01 • Instagram</Text>
            </View>
            <ExternalLink size={16} color={colors.textMuted} />
          </TactilePressable>

          <TactilePressable
            onPress={() => handleOpenLink('mailto:qortello@gmail.com')}
            style={[styles.rowItem, styles.rowDivider]}>
            <View style={styles.rowLeft}>
              <Mail size={16} color={colors.textMuted} />
              <View>
                <Text style={styles.rowTitle}>Support &amp; Contact</Text>
                <Text style={styles.rowSub}>qortello@gmail.com</Text>
              </View>
            </View>
            <ExternalLink size={16} color={colors.textMuted} />
          </TactilePressable>
        </View>
      </View>

      <CurrencyPickerModal
        visible={currencyPickerOpen}
        selectedCode={state.currencyCode}
        onSelect={setCurrency}
        onClose={() => setCurrencyPickerOpen(false)}
      />

      <DatePickerModal
        visible={dueDatePickerOpen}
        value={ledgerDueDate || undefined}
        title="IOU Due Date"
        onSelect={setLedgerDueDate}
        onClear={() => setLedgerDueDate('')}
        onClose={() => setDueDatePickerOpen(false)}
      />

      <RecurringSheet
        visible={recurringOpen}
        onClose={() => setRecurringOpen(false)}
      />

      <CategoryManagerSheet
        visible={categoriesOpen}
        onClose={() => setCategoriesOpen(false)}
      />

      <TrashBinSheet
        visible={trashOpen}
        onClose={() => setTrashOpen(false)}
      />

      <AccountDetailSheet
        wallet={selectedWallet}
        onClose={() => setSelectedWallet(null)}
      />

      <ExportSheet
        visible={exportOpen}
        onClose={() => setExportOpen(false)}
      />

      <TrustHelpSheet
        visible={trustHelpOpen}
        onClose={() => setTrustHelpOpen(false)}
      />

      <Modal
        visible={reminderPickerOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setReminderPickerOpen(false)}>
        <Pressable
          style={styles.timeBackdrop}
          onPress={() => setReminderPickerOpen(false)}>
          <Pressable style={styles.timeSheet} onPress={(e) => e.stopPropagation()}>
            <View style={styles.timeHeader}>
              <View style={styles.rowLeft}>
                <Clock size={17} color={colors.text} strokeWidth={2.2} />
                <Text style={styles.timeTitle}>Daily Reminder Time</Text>
              </View>
              <TactilePressable
                onPress={() => setReminderPickerOpen(false)}
                hitSlop={8}
                style={styles.timeCloseBtn}>
                <X size={16} color={colors.text} />
              </TactilePressable>
            </View>

            <Text style={styles.timeDisplay}>
              {formatReminderTime(draftHour, draftMinute)}
            </Text>

            <View style={styles.timeStepperRow}>
              <View style={styles.timeCol}>
                <Text style={styles.timeColLabel}>HOUR</Text>
                <View style={styles.timeControls}>
                  <TactilePressable
                    onPress={() => setDraftHour((h) => (h + 23) % 24)}
                    style={styles.timeStepBtn}>
                    <ChevronDown size={18} color={colors.text} />
                  </TactilePressable>
                  <Text style={styles.timeStepVal}>
                    {String(draftHour).padStart(2, '0')}
                  </Text>
                  <TactilePressable
                    onPress={() => setDraftHour((h) => (h + 1) % 24)}
                    style={styles.timeStepBtn}>
                    <ChevronUp size={18} color={colors.text} />
                  </TactilePressable>
                </View>
              </View>

              <View style={styles.timeCol}>
                <Text style={styles.timeColLabel}>MINUTE</Text>
                <View style={styles.timeControls}>
                  <TactilePressable
                    onPress={() => setDraftMinute((m) => (m + 55) % 60)}
                    style={styles.timeStepBtn}>
                    <ChevronDown size={18} color={colors.text} />
                  </TactilePressable>
                  <Text style={styles.timeStepVal}>
                    {String(draftMinute).padStart(2, '0')}
                  </Text>
                  <TactilePressable
                    onPress={() => setDraftMinute((m) => (m + 5) % 60)}
                    style={styles.timeStepBtn}>
                    <ChevronUp size={18} color={colors.text} />
                  </TactilePressable>
                </View>
              </View>
            </View>

            <View style={styles.timePresets}>
              {[
                { label: '9:00 AM', h: 9, m: 0 },
                { label: '1:00 PM', h: 13, m: 0 },
                { label: '8:30 PM', h: 20, m: 30 },
                { label: '10:00 PM', h: 22, m: 0 },
              ].map((preset) => {
                const active = draftHour === preset.h && draftMinute === preset.m;
                return (
                  <TactilePressable
                    key={preset.label}
                    onPress={() => {
                      setDraftHour(preset.h);
                      setDraftMinute(preset.m);
                    }}
                    style={[styles.timePresetChip, active && styles.timePresetChipActive]}>
                    <Text
                      style={[
                        styles.timePresetText,
                        active && styles.timePresetTextActive,
                      ]}>
                      {preset.label}
                    </Text>
                  </TactilePressable>
                );
              })}
            </View>

            <TactilePressable
              onPress={() => {
                setReminderTime(draftHour, draftMinute);
                setReminderPickerOpen(false);
              }}
              haptic="medium"
              style={styles.timeSaveBtn}>
              <Text style={styles.timeSaveText}>Save Reminder Time</Text>
            </TactilePressable>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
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
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandHeaderIconWrap: {
    width: 40,
    height: 30,
    borderRadius: radius.sm,
    backgroundColor: '#0B0D12',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  brandHeaderIcon: {
    width: 32,
    height: 20,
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
  subGroupLabel: {
    fontFamily: fontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: colors.textSubtle,
    marginTop: spacing.xs,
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
  typeStrip: {
    gap: spacing.xs,
  },
  typePill: {
    minHeight: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.black,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  typePillActive: {
    backgroundColor: colors.invertedBg,
    borderColor: colors.invertedBg,
  },
  typePillText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.textMuted,
  },
  typePillTextActive: {
    fontFamily: fontFamily.bold,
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
  settleAllBtn: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  datePickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.black,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 44,
  },
  datePickerText: {
    fontFamily: fontFamily.medium,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    color: colors.text,
  },
  aboutStudioTitle: {
    ...typography.h3,
  },
  aboutStudioBody: {
    ...typography.body,
    color: colors.textSecondary,
  },
  settleAllText: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    color: colors.text,
  },
  timeBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  timeSheet: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg,
    gap: spacing.md,
  },
  timeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timeTitle: {
    ...typography.h3,
  },
  timeCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.cardElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeDisplay: {
    ...typography.amountHero,
    textAlign: 'center',
  },
  timeStepperRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  timeCol: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xs,
  },
  timeColLabel: {
    ...typography.micro,
    letterSpacing: 0.8,
  },
  timeControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  timeStepBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeStepVal: {
    fontFamily: fontFamily.bold,
    fontSize: 20,
    fontVariant: ['tabular-nums'],
    color: colors.text,
    minWidth: 30,
    textAlign: 'center',
  },
  timePresets: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    justifyContent: 'center',
  },
  timePresetChip: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.black,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timePresetChipActive: {
    backgroundColor: colors.invertedBg,
    borderColor: colors.invertedBg,
  },
  timePresetText: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    color: colors.textMuted,
  },
  timePresetTextActive: {
    color: colors.invertedText,
  },
  timeSaveBtn: {
    minHeight: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  timeSaveText: {
    fontFamily: fontFamily.bold,
    fontSize: 14,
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
  repayWrap: {
    gap: spacing.xs,
    paddingBottom: spacing.xs,
  },
});
