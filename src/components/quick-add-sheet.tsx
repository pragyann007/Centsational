import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import {
  ArrowRight,
  Bookmark,
  Calendar,
  Camera,
  Copy,
  Hash,
  MessageSquare,
  Plus,
  Smile,
  Split,
  Trash2,
  X,
} from 'lucide-react-native';
import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CategoryIcon } from '@/components/category-icon';
import { CategoryPickerDialog } from '@/components/category-picker-dialog';
import { DatePickerModal } from '@/components/date-picker-modal';
import { useFriendlyError } from '@/components/friendly-error';
import { Numpad } from '@/components/numpad';
import { TactilePressable } from '@/components/tactile-pressable';
import { REACTIONS } from '@/constants/categories';
import { toLocalDateKey, useAppStore } from '@/store/app-store';
import { parseLocalDateKey } from '@/utils/analytics';
import { persistReceiptImage } from '@/utils/receipts';
import { type AppColors, fontFamily, radius, spacing } from '@/theme';
import { useAppTheme, useThemedStyles } from '@/theme/use-app-theme';
import type {
  CategoryId,
  ReactionId,
  Transaction,
  TransactionSplit,
  TransactionType,
} from '@/types/finance';
import {
  computeSplitRemainderMinor,
  evaluateCalculatorExpression,
  formatMinorUnits,
  getCurrencyMeta,
  minorToInputString,
  parseMajorToMinor,
} from '@/utils/money';

export interface QuickAddPreset {
  editingTransaction?: Transaction;
  type?: TransactionType;
  categoryId?: CategoryId;
  amountMinor?: number;
  note?: string;
  tags?: string[];
  createdAt?: string;
}

interface QuickAddContextValue {
  openQuickAdd: (preset?: QuickAddPreset) => void;
  closeQuickAdd: () => void;
}

const QuickAddContext = createContext<QuickAddContextValue | null>(null);

export function useQuickAdd() {
  const ctx = useContext(QuickAddContext);
  if (!ctx) throw new Error('useQuickAdd must be used inside QuickAddProvider');
  return ctx;
}

type DisclosurePanel = 'split' | 'tags' | 'note' | 'date' | 'mood' | null;

export function QuickAddProvider({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const {
    state,
    addTransaction,
    updateTransaction,
    duplicateTransaction,
    addFavorite,
  } = useAppStore();
  const { showFriendlyError } = useFriendlyError();

  const [visible, setVisible] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | undefined>(undefined);
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [categoryId, setCategoryId] = useState<CategoryId>('coffee');
  const [walletId, setWalletId] = useState<string>('');
  const [destWalletId, setDestWalletId] = useState<string>('');
  const [expression, setExpression] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState<string>('');
  const [splits, setSplits] = useState<TransactionSplit[]>([]);
  const [receiptUri, setReceiptUri] = useState<string | undefined>(undefined);
  const [reaction, setReaction] = useState<ReactionId | undefined>(undefined);
  const [dateOffsetDays, setDateOffsetDays] = useState<0 | 1>(0);
  const [customDateKey, setCustomDateKey] = useState<string | null>(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [presetCreatedAt, setPresetCreatedAt] = useState<string | undefined>(undefined);
  const [isPending, setIsPending] = useState(false);
  const [openPanel, setOpenPanel] = useState<DisclosurePanel>(null);
  const [categoryPickerOpen, setCategoryPickerOpen] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [amountError, setAmountError] = useState(false);
  const [tagError, setTagError] = useState(false);
  const savingRef = useRef(false);

  const openQuickAdd = useCallback(
    (preset?: QuickAddPreset) => {
      savingRef.current = false;
      const defaultWallet = state.wallets[0]?.id ?? '';
      const secondWallet = state.wallets[1]?.id ?? defaultWallet;

      setOpenPanel(null);
      setTagDraft('');
      setAmountError(false);
      setTagError(false);

      if (preset?.editingTransaction) {
        const tx = preset.editingTransaction;
        setEditingTx(tx);
        setTxType(tx.type);
        setCategoryId(tx.categoryId);
        setWalletId(tx.walletId || defaultWallet);
        setDestWalletId(tx.destinationWalletId || secondWallet);
        setExpression(minorToInputString(tx.amountMinor, state.currencyCode));
        setNote(tx.note);
        setTags(tx.tags ?? []);
        setSplits(tx.splits ?? []);
        setReceiptUri(tx.receiptUri);
        setReaction(tx.reaction);
        setIsPending(Boolean(tx.isPending));
        const txKey = toLocalDateKey(new Date(tx.createdAt));
        const todayKey = toLocalDateKey(new Date());
        const yesterdayKey = toLocalDateKey(new Date(Date.now() - 24 * 60 * 60 * 1000));
        if (txKey === todayKey) {
          setDateOffsetDays(0);
          setCustomDateKey(null);
        } else if (txKey === yesterdayKey) {
          setDateOffsetDays(1);
          setCustomDateKey(null);
        } else {
          setDateOffsetDays(0);
          setCustomDateKey(txKey);
        }
        setPresetCreatedAt(undefined);
      } else {
        setEditingTx(undefined);
        setTxType(preset?.type ?? 'expense');
        setCategoryId(preset?.categoryId ?? state.categories[0]?.id ?? 'coffee');
        setWalletId(defaultWallet);
        setDestWalletId(secondWallet);
        setExpression(
          preset?.amountMinor
            ? minorToInputString(preset.amountMinor, state.currencyCode)
            : ''
        );
        setNote(preset?.note ?? '');
        setTags(preset?.tags ?? []);
        setSplits([]);
        setReceiptUri(undefined);
        setReaction(undefined);
        setIsPending(false);
        setDateOffsetDays(0);
        setCustomDateKey(null);
        setPresetCreatedAt(preset?.createdAt);
      }
      setVisible(true);
    },
    [state.categories, state.currencyCode, state.wallets]
  );

  const closeQuickAdd = useCallback(() => {
    setVisible(false);
  }, []);

  const evalResult = useMemo(
    () => evaluateCalculatorExpression(expression, state.currencyCode),
    [expression, state.currencyCode]
  );

  const currencyMeta = getCurrencyMeta(state.currencyCode);

  const availableCategories = useMemo(
    () => state.categories.filter((c) => c.type === 'both' || c.type === txType),
    [state.categories, txType]
  );

  const selectedCategoryMeta = useMemo(
    () =>
      state.categories.find((c) => c.id === categoryId) ??
      availableCategories[0] ??
      state.categories[0],
    [availableCategories, categoryId, state.categories]
  );

  const quickCategoryPills = useMemo(() => {
    const top = availableCategories.slice(0, 5);
    if (selectedCategoryMeta && !top.some((c) => c.id === selectedCategoryMeta.id)) {
      return [selectedCategoryMeta, ...top.slice(0, 4)];
    }
    return top;
  }, [availableCategories, selectedCategoryMeta]);
  const splitRemainderMinor = useMemo(
    () =>
      computeSplitRemainderMinor(
        evalResult.totalMinor,
        splits.map((s) => s.amountMinor)
      ),
    [evalResult.totalMinor, splits]
  );

  const canSave = useMemo(() => {
    if (!evalResult.isValid || evalResult.totalMinor <= 0) return false;
    if (txType === 'transfer') {
      return Boolean(walletId && destWalletId && walletId !== destWalletId);
    }
    if (splits.length > 0 && splitRemainderMinor < 0) {
      return false;
    }
    return true;
  }, [destWalletId, evalResult.isValid, evalResult.totalMinor, splitRemainderMinor, splits.length, txType, walletId]);

  const handlePickReceipt = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showFriendlyError({
          title: 'Photo access needed',
          message: 'Allow photo library access in your device settings to attach a receipt.',
          supportCode: 'CEN-IMG-PERM',
        });
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.55,
        exif: false,
        allowsEditing: false,
      });
      if (!result.canceled && result.assets[0]?.uri) {
        const storedUri = persistReceiptImage(result.assets[0].uri);
        setReceiptUri(storedUri);
      }
    } catch {
      showFriendlyError({
        title: 'Could not open photos',
        message: 'Check photo library permission in your device settings and try again.',
        supportCode: 'CEN-IMG-01',
      });
    }
  };

  const handleAddTag = () => {
    const clean = tagDraft.trim().replace(/^#+/, '').toLowerCase();
    if (!clean) {
      setTagError(true);
      return;
    }
    if (!tags.includes(clean)) {
      setTags((prev) => [...prev, clean]);
    }
    setTagDraft('');
    setTagError(false);
  };

  const handleAddSplitRow = () => {
    const fallbackCat = availableCategories[1]?.id ?? availableCategories[0]?.id ?? 'other';
    const defaultAmt = splitRemainderMinor > 0 ? Math.trunc(splitRemainderMinor / 2) : 0;
    setSplits((prev) => [
      ...prev,
      {
        id: `sp-${Date.now().toString(36)}-${prev.length}`,
        categoryId: fallbackCat,
        amountMinor: defaultAmt,
      },
    ]);
  };

  const handleSave = () => {
    if (!canSave) {
      if (!evalResult.isValid || evalResult.totalMinor <= 0) {
        setAmountError(true);
      }
      return;
    }
    if (savingRef.current) return;
    savingRef.current = true;
    const sourceWalletId = walletId || state.wallets[0]?.id || 'wal-cash';

    let targetDate: Date;
    if (customDateKey) {
      const parsed = parseLocalDateKey(customDateKey) ?? new Date();
      parsed.setHours(12, 0, 0, 0);
      targetDate = parsed;
    } else if (editingTx) {
      const origKey = toLocalDateKey(new Date(editingTx.createdAt));
      const chosenOffsetKey = toLocalDateKey(
        new Date(Date.now() - dateOffsetDays * 24 * 60 * 60 * 1000)
      );
      targetDate =
        origKey === chosenOffsetKey
          ? new Date(editingTx.createdAt)
          : new Date(Date.now() - dateOffsetDays * 24 * 60 * 60 * 1000);
    } else if (presetCreatedAt && dateOffsetDays === 0) {
      targetDate = new Date(presetCreatedAt);
    } else {
      targetDate = new Date(Date.now() - dateOffsetDays * 24 * 60 * 60 * 1000);
    }

    if (process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }

    const cleanSplits =
      txType !== 'transfer' && splits.length > 0
        ? splits.filter((s) => s.amountMinor > 0)
        : undefined;

    const payload = {
      type: txType,
      amountMinor: evalResult.totalMinor,
      categoryId: txType === 'transfer' ? 'other' : categoryId,
      walletId: sourceWalletId,
      destinationWalletId: txType === 'transfer' ? destWalletId : undefined,
      splits: cleanSplits && cleanSplits.length > 0 ? cleanSplits : undefined,
      tags: tags.length > 0 ? tags : undefined,
      note: note.trim(),
      receiptUri,
      reaction: txType === 'expense' ? reaction : undefined,
      isPending: isPending || undefined,
      createdAt: targetDate.toISOString(),
    };

    if (editingTx) {
      updateTransaction({ ...editingTx, ...payload });
    } else {
      addTransaction(payload);
    }

    setSavedToast(editingTx ? 'Updated!' : 'Logged!');
    setTimeout(() => setSavedToast(null), 1600);
    setVisible(false);
  };

  const handleBookmark = () => {
    if (!evalResult.isValid) return;
    const cat = state.categories.find((c) => c.id === categoryId);
    addFavorite({
      label: note.trim() || cat?.label || 'Quick Tap',
      categoryId,
      amountMinor: evalResult.totalMinor,
      walletId: walletId || undefined,
      type: txType === 'transfer' ? 'expense' : txType,
      tags: tags.length > 0 ? tags : undefined,
    });
    if (process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android') {
      Haptics.selectionAsync().catch(() => {});
    }
    setSavedToast('Bookmarked to Quick Tap');
    setTimeout(() => setSavedToast(null), 1800);
  };

  const handleDuplicateEditing = () => {
    if (!editingTx) return;
    duplicateTransaction(editingTx.id);
    if (process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    setVisible(false);
  };

  const togglePanel = (panel: DisclosurePanel) => {
    setOpenPanel((prev) => (prev === panel ? null : panel));
  };

  const contextValue = useMemo(
    () => ({ openQuickAdd, closeQuickAdd }),
    [openQuickAdd, closeQuickAdd]
  );

  return (
    <QuickAddContext value={contextValue}>
      {children}

      {savedToast && (
        <Animated.View
          entering={FadeIn.duration(160)}
          exiting={FadeOut.duration(180)}
          style={[styles.microToast, { top: insets.top + spacing.md }]}
          pointerEvents="none">
          <Text style={styles.microToastText}>{savedToast}</Text>
        </Animated.View>
      )}

      <Modal
        visible={visible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeQuickAdd}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined}>
          <View
            onTouchStart={() => Keyboard.dismiss()}
            style={[
              styles.sheetRoot,
              {
                paddingTop: process.env.EXPO_OS === 'ios' ? spacing.lg : insets.top + spacing.md,
                paddingBottom: insets.bottom + spacing.md,
              },
            ]}>
          {/* Header: 3-way mode toggle + Bookmark/Duplicate/Close */}
          <View style={styles.sheetHeader}>
            <View style={styles.typeToggle}>
              {(['expense', 'income', 'transfer'] as const).map((t) => {
                const active = txType === t;
                const label = t === 'expense' ? 'Spend' : t === 'income' ? 'Income' : 'Transfer';
                return (
                  <TactilePressable
                    key={t}
                    haptic="selection"
                    onPress={() => {
                      setTxType(t);
                      setOpenPanel(null);
                      if (t === 'income' && categoryId === 'coffee') {
                        setCategoryId('salary');
                      } else if (
                        t === 'expense' &&
                        (categoryId === 'salary' || categoryId === 'freelance')
                      ) {
                        setCategoryId('coffee');
                      }
                    }}
                    style={[styles.typeBtn, active && styles.typeBtnActive]}>
                    <Text style={[styles.typeBtnText, active && styles.typeBtnTextActive]}>
                      {label}
                    </Text>
                  </TactilePressable>
                );
              })}
            </View>

            <View style={styles.headerActions}>
              {editingTx ? (
                <TactilePressable
                  onPress={handleDuplicateEditing}
                  hitSlop={8}
                  accessibilityLabel="Duplicate entry"
                  style={styles.iconBtn}>
                  <Copy size={17} color={colors.text} strokeWidth={2} />
                </TactilePressable>
              ) : (
                <TactilePressable
                  onPress={handleBookmark}
                  hitSlop={8}
                  accessibilityLabel="Bookmark as Quick Tap"
                  style={styles.iconBtn}>
                  <Bookmark size={17} color={colors.text} strokeWidth={2} />
                </TactilePressable>
              )}

              <TactilePressable
                onPress={closeQuickAdd}
                hitSlop={10}
                accessibilityLabel="Close quick add"
                style={styles.iconBtn}>
                <X size={20} color={colors.text} strokeWidth={2.2} />
              </TactilePressable>
            </View>
          </View>

          {/* Amount + Calculator Display */}
          <View style={[styles.displayBox, amountError && styles.displayBoxError]}>
            <Text style={styles.expressionText} numberOfLines={1} adjustsFontSizeToFit>
              {expression ? `${currencyMeta.symbol} ${expression}` : `${currencyMeta.symbol} 0`}
            </Text>
            {evalResult.hasOperator && (
              <Text style={styles.evaluatedText}>
                = {formatMinorUnits(evalResult.totalMinor, state.currencyCode)}
              </Text>
            )}
          </View>
          {amountError && (
            <Text style={styles.errorText}>Write something before submitting.</Text>
          )}

          {/* Primary Surface: Category or Transfer Accounts */}
          {txType === 'transfer' ? (
            <View style={styles.transferBox}>
              <View style={styles.transferCol}>
                <Text style={styles.transferLabel}>FROM</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.walletStrip}>
                  {state.wallets.map((w) => {
                    const selected = walletId === w.id;
                    return (
                      <TactilePressable
                        key={w.id}
                        haptic="selection"
                        onPress={() => setWalletId(w.id)}
                        style={[styles.walletPill, selected && styles.walletPillActive]}>
                        <Text
                          style={[
                            styles.walletPillText,
                            selected && styles.walletPillTextActive,
                          ]}>
                          {w.name}
                        </Text>
                      </TactilePressable>
                    );
                  })}
                </ScrollView>
              </View>

              <ArrowRight size={16} color={colors.textMuted} strokeWidth={2} />

              <View style={styles.transferCol}>
                <Text style={styles.transferLabel}>TO</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.walletStrip}>
                  {state.wallets.map((w) => {
                    const selected = destWalletId === w.id;
                    const disabled = w.id === walletId;
                    return (
                      <TactilePressable
                        key={w.id}
                        haptic="selection"
                        disabled={disabled}
                        onPress={() => setDestWalletId(w.id)}
                        style={[
                          styles.walletPill,
                          selected && styles.walletPillActive,
                          disabled && styles.walletPillDisabled,
                        ]}>
                        <Text
                          style={[
                            styles.walletPillText,
                            selected && styles.walletPillTextActive,
                          ]}>
                          {w.name}
                        </Text>
                      </TactilePressable>
                    );
                  })}
                </ScrollView>
              </View>
            </View>
          ) : (
            <>
              <View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.chipStrip}>
                  <TactilePressable
                    haptic="selection"
                    onPress={() => setCategoryPickerOpen(true)}
                    style={[styles.catChip, styles.catChipBrowse]}>
                    <Text style={styles.catLabel}>All Categories ▾</Text>
                  </TactilePressable>

                  {quickCategoryPills.map((cat) => {
                    const selected = categoryId === cat.id;
                    return (
                      <TactilePressable
                        key={cat.id}
                        haptic="selection"
                        onPress={() => setCategoryId(cat.id)}
                        style={[styles.catChip, selected && styles.catChipActive]}>
                        <CategoryIcon
                          categoryId={cat.id}
                          category={cat}
                          size={15}
                          color={selected ? colors.invertedText : colors.text}
                        />
                        <Text style={[styles.catLabel, selected && styles.catLabelActive]}>
                          {cat.label}
                        </Text>
                      </TactilePressable>
                    );
                  })}
                </ScrollView>
              </View>

              <View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  contentContainerStyle={styles.walletStrip}>
                  {state.wallets.map((w) => {
                    const selected = (walletId || state.wallets[0]?.id) === w.id;
                    return (
                      <TactilePressable
                        key={w.id}
                        haptic="selection"
                        onPress={() => setWalletId(w.id)}
                        style={[styles.walletPill, selected && styles.walletPillActive]}>
                        <Text
                          style={[
                            styles.walletPillText,
                            selected && styles.walletPillTextActive,
                          ]}>
                          {w.name}
                        </Text>
                      </TactilePressable>
                    );
                  })}
                </ScrollView>
              </View>
            </>
          )}

          {/* Progressive Disclosure Pills */}
          <View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.disclosureStrip}>
              {txType !== 'transfer' && (
                <TactilePressable
                  onPress={() => togglePanel('split')}
                  style={[
                    styles.disclosureChip,
                    (openPanel === 'split' || splits.length > 0) && styles.disclosureChipActive,
                  ]}>
                  <Split
                    size={13}
                    color={
                      openPanel === 'split' || splits.length > 0
                        ? colors.invertedText
                        : colors.textMuted
                    }
                  />
                  <Text
                    style={[
                      styles.disclosureText,
                      (openPanel === 'split' || splits.length > 0) && styles.disclosureTextActive,
                    ]}>
                    {splits.length > 0 ? `Split (${splits.length})` : '+ Split'}
                  </Text>
                </TactilePressable>
              )}

              <TactilePressable
                onPress={() => togglePanel('tags')}
                style={[
                  styles.disclosureChip,
                  (openPanel === 'tags' || tags.length > 0) && styles.disclosureChipActive,
                ]}>
                <Hash
                  size={13}
                  color={
                    openPanel === 'tags' || tags.length > 0 ? colors.invertedText : colors.textMuted
                  }
                />
                <Text
                  style={[
                    styles.disclosureText,
                    (openPanel === 'tags' || tags.length > 0) && styles.disclosureTextActive,
                  ]}>
                  {tags.length > 0 ? `${tags.length} tag` : 'Tag'}
                </Text>
              </TactilePressable>

              <TactilePressable
                onPress={handlePickReceipt}
                style={[
                  styles.disclosureChip,
                  receiptUri && styles.disclosureChipActive,
                ]}>
                <Camera
                  size={13}
                  color={receiptUri ? colors.invertedText : colors.textMuted}
                />
                <Text
                  style={[
                    styles.disclosureText,
                    receiptUri && styles.disclosureTextActive,
                  ]}>
                  {receiptUri ? 'Receipt ✓' : 'Receipt'}
                </Text>
              </TactilePressable>

              <TactilePressable
                onPress={() => togglePanel('note')}
                style={[
                  styles.disclosureChip,
                  (openPanel === 'note' || Boolean(note)) && styles.disclosureChipActive,
                ]}>
                <MessageSquare
                  size={13}
                  color={
                    openPanel === 'note' || Boolean(note) ? colors.invertedText : colors.textMuted
                  }
                />
                <Text
                  style={[
                    styles.disclosureText,
                    (openPanel === 'note' || Boolean(note)) && styles.disclosureTextActive,
                  ]}>
                  {note ? 'Note ✓' : 'Note'}
                </Text>
              </TactilePressable>

              <TactilePressable
                onPress={() => togglePanel('date')}
                style={[
                  styles.disclosureChip,
                  (openPanel === 'date' || dateOffsetDays > 0 || Boolean(customDateKey) || isPending) &&
                    styles.disclosureChipActive,
                ]}>
                <Calendar
                  size={13}
                  color={
                    openPanel === 'date' || dateOffsetDays > 0 || Boolean(customDateKey) || isPending
                      ? colors.invertedText
                      : colors.textMuted
                  }
                />
                <Text
                  style={[
                    styles.disclosureText,
                    (openPanel === 'date' || dateOffsetDays > 0 || Boolean(customDateKey) || isPending) &&
                      styles.disclosureTextActive,
                  ]}>
                  {isPending
                    ? 'Pending'
                    : customDateKey
                    ? customDateKey
                    : dateOffsetDays === 1
                    ? 'Yesterday'
                    : 'Date'}
                </Text>
              </TactilePressable>

              {txType === 'expense' && (
                <TactilePressable
                  onPress={() => togglePanel('mood')}
                  style={[
                    styles.disclosureChip,
                    (openPanel === 'mood' || Boolean(reaction)) && styles.disclosureChipActive,
                  ]}>
                  <Smile
                    size={13}
                    color={
                      openPanel === 'mood' || Boolean(reaction)
                        ? colors.invertedText
                        : colors.textMuted
                    }
                  />
                  <Text
                    style={[
                      styles.disclosureText,
                      (openPanel === 'mood' || Boolean(reaction)) && styles.disclosureTextActive,
                    ]}>
                    {reaction
                      ? REACTIONS.find((r) => r.id === reaction)?.emoji ?? 'Mood'
                      : 'Mood'}
                  </Text>
                </TactilePressable>
              )}
            </ScrollView>
          </View>

          {/* Compact Receipt Preview Chip */}
          {receiptUri && (
            <View style={styles.receiptPreviewRow}>
              <Image
                source={{ uri: receiptUri }}
                style={styles.receiptThumb}
                contentFit="cover"
                cachePolicy="memory-disk"
                recyclingKey={receiptUri}
                transition={120}
              />
              <Text style={styles.receiptLabel}>Receipt attached</Text>
              <TactilePressable onPress={() => setReceiptUri(undefined)} hitSlop={8}>
                <Trash2 size={14} color={colors.danger} />
              </TactilePressable>
            </View>
          )}

          {/* Expanded Optional Panel (only one open at a time) */}
          {openPanel === 'note' && (
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="Short note (optional)..."
              placeholderTextColor={colors.textSubtle}
              style={styles.noteInput}
              returnKeyType="done"
              autoFocus
            />
          )}

          {openPanel === 'tags' && (
            <View style={styles.panelBox}>
              <View style={styles.tagInputRow}>
                <TextInput
                  value={tagDraft}
                  onChangeText={(t) => {
                    setTagDraft(t);
                    if (tagError && t.trim()) setTagError(false);
                  }}
                  placeholder="Add #tag (e.g. work, trip)"
                  placeholderTextColor={colors.textSubtle}
                  style={[styles.noteInput, styles.flex, tagError && styles.inputError]}
                  onSubmitEditing={handleAddTag}
                  returnKeyType="done"
                />
                <TactilePressable onPress={handleAddTag} style={styles.smallAddBtn}>
                  <Plus size={16} color={colors.invertedText} />
                </TactilePressable>
              </View>
              {tagError && (
                <Text style={styles.errorText}>Write something before submitting.</Text>
              )}
              {tags.length > 0 && (
                <View style={styles.tagPillsRow}>
                  {tags.map((t) => (
                    <TactilePressable
                      key={t}
                      onPress={() => setTags((prev) => prev.filter((item) => item !== t))}
                      style={styles.tagPill}>
                      <Text style={styles.tagPillText}>#{t} ×</Text>
                    </TactilePressable>
                  ))}
                </View>
              )}
            </View>
          )}

          {openPanel === 'date' && (
            <View style={styles.panelRow}>
              {([0, 1] as const).map((offset) => {
                const active = dateOffsetDays === offset && !customDateKey && !isPending;
                const label = offset === 0 ? 'Today' : 'Yesterday';
                return (
                  <TactilePressable
                    key={offset}
                    onPress={() => {
                      setDateOffsetDays(offset);
                      setCustomDateKey(null);
                      setIsPending(false);
                    }}
                    style={[styles.panelOption, active && styles.panelOptionActive]}>
                    <Text style={[styles.panelOptionText, active && styles.panelOptionTextActive]}>
                      {label}
                    </Text>
                  </TactilePressable>
                );
              })}
              <TactilePressable
                onPress={() => setDatePickerOpen(true)}
                style={[
                  styles.panelOption,
                  styles.panelOptionIcon,
                  Boolean(customDateKey) && !isPending && styles.panelOptionActive,
                ]}>
                <Calendar
                  size={13}
                  color={Boolean(customDateKey) && !isPending ? colors.invertedText : colors.text}
                />
                <Text
                  style={[
                    styles.panelOptionText,
                    Boolean(customDateKey) && !isPending && styles.panelOptionTextActive,
                  ]}>
                  {customDateKey ?? 'Calendar'}
                </Text>
              </TactilePressable>
              <TactilePressable
                onPress={() => setIsPending((v) => !v)}
                style={[styles.panelOption, isPending && styles.panelOptionActive]}>
                <Text style={[styles.panelOptionText, isPending && styles.panelOptionTextActive]}>
                  Pending
                </Text>
              </TactilePressable>
            </View>
          )}

          {openPanel === 'mood' && (
            <View style={styles.panelRow}>
              {REACTIONS.map((item) => {
                const active = reaction === item.id;
                return (
                  <TactilePressable
                    key={item.id}
                    onPress={() => setReaction(active ? undefined : item.id)}
                    style={[styles.panelOption, active && styles.panelOptionActive]}>
                    <Text style={[styles.panelOptionText, active && styles.panelOptionTextActive]}>
                      {item.emoji} {item.label}
                    </Text>
                  </TactilePressable>
                );
              })}
            </View>
          )}

          {openPanel === 'split' && (
            <View style={styles.panelBox}>
              <View style={styles.splitHeader}>
                <Text style={styles.splitRemainderText}>
                  Remainder:{' '}
                  {formatMinorUnits(splitRemainderMinor, state.currencyCode, {
                    omitDecimalsIfZero: true,
                  })}
                </Text>
                <TactilePressable onPress={handleAddSplitRow} style={styles.smallAddBtn}>
                  <Plus size={14} color={colors.invertedText} />
                </TactilePressable>
              </View>
              {splits.map((sp, idx) => (
                <View key={sp.id} style={styles.splitRow}>
                  <TactilePressable
                    onPress={() => {
                      const curIdx = availableCategories.findIndex((c) => c.id === sp.categoryId);
                      const next = availableCategories[(curIdx + 1) % availableCategories.length];
                      setSplits((prev) =>
                        prev.map((row) =>
                          row.id === sp.id ? { ...row, categoryId: next.id } : row
                        )
                      );
                    }}
                    style={styles.splitCatBtn}>
                    <Text style={styles.splitCatText}>
                      {state.categories.find((c) => c.id === sp.categoryId)?.label ?? sp.categoryId}
                    </Text>
                  </TactilePressable>

                  <TextInput
                    defaultValue={minorToInputString(sp.amountMinor, state.currencyCode)}
                    onChangeText={(txt) => {
                      const minor = parseMajorToMinor(txt, state.currencyCode);
                      setSplits((prev) =>
                        prev.map((row, rIdx) =>
                          rIdx === idx ? { ...row, amountMinor: minor } : row
                        )
                      );
                    }}
                    keyboardType="decimal-pad"
                    placeholder="0"
                    placeholderTextColor={colors.textSubtle}
                    style={styles.splitAmtInput}
                  />

                  <TactilePressable
                    onPress={() => setSplits((prev) => prev.filter((row) => row.id !== sp.id))}
                    hitSlop={8}>
                    <X size={16} color={colors.textMuted} />
                  </TactilePressable>
                </View>
              ))}
            </View>
          )}

          {/* Calculator Numpad */}
          <View style={styles.numpadSection}>
            <Numpad
              value={expression}
              onChange={(next) => {
                setExpression(next);
                if (amountError && next.trim()) setAmountError(false);
              }}
              showOperators
              compact={openPanel !== null}
            />
          </View>

          {/* Save CTA */}
          <TactilePressable
            onPress={handleSave}
            haptic="medium"
            style={[styles.saveCta, !canSave && styles.saveCtaDisabled]}>
            <Text style={styles.saveCtaText}>
              {editingTx ? 'Update Entry' : txType === 'transfer' ? 'Save Transfer' : 'Save Entry'}
            </Text>
          </TactilePressable>
          </View>
        </KeyboardAvoidingView>

        <DatePickerModal
          visible={datePickerOpen}
          value={customDateKey ?? undefined}
          title="Transaction Date"
          onSelect={(iso) => {
            setCustomDateKey(iso);
            setDateOffsetDays(0);
            setIsPending(false);
          }}
          onClear={() => {
            setCustomDateKey(null);
            setDateOffsetDays(0);
          }}
          onClose={() => setDatePickerOpen(false)}
        />

        <CategoryPickerDialog
          visible={categoryPickerOpen}
          initialMode={txType === 'income' ? 'income' : 'expense'}
          selectedId={categoryId}
          onSelect={(id, pickedMode) => {
            setCategoryId(id);
            if (txType !== pickedMode) {
              setTxType(pickedMode);
            }
          }}
          onClose={() => setCategoryPickerOpen(false)}
        />
      </Modal>
    </QuickAddContext>
  );
}

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
  flex: {
    flex: 1,
  },
  microToast: {
    position: 'absolute',
    alignSelf: 'center',
    zIndex: 99,
    backgroundColor: colors.invertedBg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  microToastText: {
    fontFamily: fontFamily.bold,
    fontSize: 13,
    color: colors.invertedText,
  },
  sheetRoot: {
    flex: 1,
    backgroundColor: colors.black,
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  typeToggle: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    padding: 3,
    gap: 2,
  },
  typeBtn: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeBtnActive: {
    backgroundColor: colors.invertedBg,
  },
  typeBtnText: {
    fontFamily: fontFamily.semibold,
    fontSize: 13,
    color: colors.textMuted,
  },
  typeBtnTextActive: {
    color: colors.invertedText,
  },
  headerActions: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  displayBox: {
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'flex-end',
    justifyContent: 'center',
    minHeight: 76,
  },
  expressionText: {
    fontFamily: fontFamily.extrabold,
    fontSize: 32,
    lineHeight: 42,
    letterSpacing: -0.8,
    fontVariant: ['tabular-nums'],
    color: colors.text,
  },
  evaluatedText: {
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    color: colors.textMuted,
    marginTop: 2,
  },
  transferBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  transferCol: {
    flex: 1,
    gap: 6,
  },
  transferLabel: {
    fontFamily: fontFamily.bold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: colors.textMuted,
  },
  chipStrip: {
    gap: spacing.sm,
    paddingVertical: 2,
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  catChipActive: {
    backgroundColor: colors.invertedBg,
    borderColor: colors.invertedBg,
  },
  catChipBrowse: {
    borderColor: colors.borderStrong,
    backgroundColor: colors.cardElevated,
  },
  catLabel: {
    fontFamily: fontFamily.semibold,
    fontSize: 13,
    color: colors.text,
  },
  catLabelActive: {
    color: colors.invertedText,
  },
  walletStrip: {
    gap: spacing.xs,
  },
  walletPill: {
    minHeight: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.canvas,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  walletPillActive: {
    borderColor: colors.text,
    backgroundColor: colors.cardElevated,
  },
  walletPillDisabled: {
    opacity: 0.35,
  },
  walletPillText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.textMuted,
  },
  walletPillTextActive: {
    color: colors.text,
    fontFamily: fontFamily.semibold,
  },
  disclosureStrip: {
    gap: spacing.xs,
    paddingVertical: 2,
  },
  disclosureChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 32,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  disclosureChipActive: {
    backgroundColor: colors.invertedBg,
    borderColor: colors.invertedBg,
  },
  disclosureText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.textMuted,
  },
  disclosureTextActive: {
    fontFamily: fontFamily.semibold,
    color: colors.invertedText,
  },
  receiptPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.xs,
    paddingRight: spacing.md,
  },
  receiptThumb: {
    width: 32,
    height: 32,
    borderRadius: radius.xs,
  },
  receiptLabel: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.textSecondary,
  },
  noteInput: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 42,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    color: colors.text,
  },
  panelBox: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.sm,
    gap: spacing.xs,
  },
  tagInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  smallAddBtn: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.invertedBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  tagPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  tagPillText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.text,
  },
  panelRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  panelOption: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelOptionIcon: {
    flexDirection: 'row',
    gap: 5,
  },
  panelOptionActive: {
    backgroundColor: colors.invertedBg,
    borderColor: colors.invertedBg,
  },
  panelOptionText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.text,
  },
  panelOptionTextActive: {
    fontFamily: fontFamily.bold,
    color: colors.invertedText,
  },
  splitHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  splitRemainderText: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    color: colors.textMuted,
  },
  splitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  splitCatBtn: {
    paddingHorizontal: spacing.md,
    minHeight: 36,
    borderRadius: radius.pill,
    backgroundColor: colors.black,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    justifyContent: 'center',
  },
  splitCatText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.text,
  },
  splitAmtInput: {
    flex: 1,
    backgroundColor: colors.black,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    minHeight: 36,
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    color: colors.text,
  },
  numpadSection: {
    marginTop: 'auto',
  },
  saveCta: {
    minHeight: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveCtaDisabled: {
    opacity: 0.35,
  },
  saveCtaText: {
    fontFamily: fontFamily.bold,
    fontSize: 16,
    color: colors.invertedText,
  },
  displayBoxError: {
    borderColor: colors.danger,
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
