import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { type Href, router } from 'expo-router';
import { Award, Bell, BellOff, CalendarCheck, CalendarClock, Check, Eye, EyeOff, Flame, HelpCircle, Menu, Plus, RotateCcw, Search, X, Zap } from 'lucide-react-native';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AccountDetailSheet } from '@/components/account-detail-sheet';
import { CategoryIcon, WalletIcon } from '@/components/category-icon';
import { HelpTooltipButton } from '@/components/help-tooltip';
import { useQuickAdd } from '@/components/quick-add-sheet';
import { SearchSheet } from '@/components/search-sheet';
import { TactilePressable } from '@/components/tactile-pressable';
import { TransactionRow } from '@/components/transaction-row';
import { toLocalDateKey, useAppStore } from '@/store/app-store';
import { type AppColors, type AppTypography, fontFamily, radius, spacing } from '@/theme';
import { useAppTheme, useThemedStyles } from '@/theme/use-app-theme';
import type { QuickFavorite, Transaction, Wallet } from '@/types/finance';
import { formatMinorUnits } from '@/utils/money';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Morning, boss';
  if (hour < 17) return 'Afternoon vibes';
  return 'Evening check-in';
}

function getDaySectionTitle(isoDate: string): string {
  const d = new Date(isoDate);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfTarget = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfTarget) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

interface TransactionSection {
  title: string;
  data: Transaction[];
}

export function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const {
    state,
    lastDeletedTransaction,
    totalBalanceMinor,
    todaySpentMinor,
    monthSpentMinor,
    streakCount,
    missedYesterdayKey,
    toggleHideAmounts,
    toggleReminders,
    addTransaction,
    duplicateTransaction,
    deleteTransaction,
    undoDeleteTransaction,
    toggleNoSpendDay,
    forgiveStreakDay,
    markAppTourSeen,
    markRecurringPaid,
  } = useAppStore();
  const { openQuickAdd } = useQuickAdd();

  const [searchOpen, setSearchOpen] = useState(false);
  const [selectedWallet, setSelectedWallet] = useState<Wallet | null>(null);
  const [noSpendToast, setNoSpendToast] = useState<string | null>(null);
  const noSpendToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevBalanceRef = useRef<number | null>(null);
  const reducedMotion = useReducedMotion();
  const balanceScale = useSharedValue(1);

  // Subtle GPU-friendly micro-pop when total balance changes after initial mount
  useEffect(() => {
    if (prevBalanceRef.current === null) {
      prevBalanceRef.current = totalBalanceMinor;
      return;
    }
    if (prevBalanceRef.current !== totalBalanceMinor) {
      prevBalanceRef.current = totalBalanceMinor;
      if (!reducedMotion) {
        balanceScale.set(
          withSequence(
            withTiming(1.035, { duration: 110 }),
            withSpring(1, { damping: 14, stiffness: 220 })
          )
        );
      }
    }
  }, [balanceScale, reducedMotion, totalBalanceMinor]);

  const balanceAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: balanceScale.get() }],
  }));

  const showGuidePrompt = state.hasCompletedOnboarding && !state.hasSeenAppTour;

  useEffect(() => {
    return () => {
      if (noSpendToastTimerRef.current) {
        clearTimeout(noSpendToastTimerRef.current);
      }
    };
  }, []);

  const todayKey = toLocalDateKey();
  const isNoSpendToday = state.habits.noSpendDates.includes(todayKey);
  const activeRecurringRules = useMemo(
    () => state.recurringRules.filter((r) => r.active),
    [state.recurringRules]
  );

  const walletNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const w of state.wallets) {
      map[w.id] = w.name;
    }
    return map;
  }, [state.wallets]);

  const sections = useMemo<TransactionSection[]>(() => {
    const groups = new Map<string, Transaction[]>();
    for (const tx of state.transactions) {
      const label = getDaySectionTitle(tx.createdAt);
      const list = groups.get(label);
      if (list) {
        list.push(tx);
      } else {
        groups.set(label, [tx]);
      }
    }
    return Array.from(groups.entries()).map(([title, data]) => ({ title, data }));
  }, [state.transactions]);

  const budgetLeftMinor = Math.max(0, state.monthlyBudgetMinor - monthSpentMinor);
  const budgetRatio =
    state.monthlyBudgetMinor > 0
      ? Math.min(1, monthSpentMinor / state.monthlyBudgetMinor)
      : 0;
  const budgetUsedPct =
    state.monthlyBudgetMinor > 0
      ? Math.round((monthSpentMinor / state.monthlyBudgetMinor) * 100)
      : 0;
  const todayBudgetPct =
    state.monthlyBudgetMinor > 0
      ? Math.round((todaySpentMinor / state.monthlyBudgetMinor) * 100)
      : 0;
  const noSpendTotalCount = state.habits.noSpendDates.length;
  const isOverBudget =
    state.monthlyBudgetMinor > 0 && monthSpentMinor >= state.monthlyBudgetMinor;
  const isNearBudget =
    state.monthlyBudgetMinor > 0 && budgetRatio >= 0.8 && !isOverBudget;
  const isWarningBudget =
    state.monthlyBudgetMinor > 0 && budgetRatio >= 0.6 && budgetRatio < 0.8;
  const budgetBarColor =
    isOverBudget || isNearBudget
      ? colors.danger
      : isWarningBudget
      ? colors.warning
      : colors.positive;

  const handleQuickFavorite = (fav: QuickFavorite) => {
    const defaultWallet = state.wallets[0]?.id ?? 'wal-cash';
    if (process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }
    addTransaction({
      type: fav.type ?? 'expense',
      amountMinor: fav.amountMinor,
      categoryId: fav.categoryId,
      walletId: fav.walletId ?? defaultWallet,
      tags: fav.tags,
      note: fav.note ?? 'Quick tap',
    });
  };

  const handleToggleNoSpend = () => {
    const turningOn = !isNoSpendToday;
    toggleNoSpendDay(todayKey);
    if (turningOn) {
      if (process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      const nextStreak = streakCount > 0 ? streakCount + 1 : 1;
      const msg =
        noSpendTotalCount === 0
          ? `First No-Spend Day badge earned! ${nextStreak}d streak`
          : `No-Spend Day locked! ${nextStreak}d streak`;
      setNoSpendToast(msg);
      if (noSpendToastTimerRef.current) {
        clearTimeout(noSpendToastTimerRef.current);
      }
      noSpendToastTimerRef.current = setTimeout(() => {
        setNoSpendToast(null);
      }, 2600);
    }
  };

  const renderHeader = () => (
    <View style={styles.headerContent}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <View style={styles.brandIconWrap}>
            <Image
              source={require('@/images/app-icon-logo-icon-transparent-white.png')}
              style={styles.brandIcon}
              contentFit="contain"
            />
          </View>
          <View style={styles.brandTextWrap}>
            <Text style={styles.brandName} numberOfLines={1}>
              Centsational
            </Text>
            <Text style={styles.greetingText} numberOfLines={1}>
              {getGreeting()}
            </Text>
          </View>
        </View>

        <View style={styles.topActions}>
          <View
            style={[
              styles.headerStreakPill,
              streakCount > 0 && styles.headerStreakPillActive,
            ]}
            accessibilityLabel={`${streakCount} day streak`}>
            <Flame
              size={13}
              color={streakCount > 0 ? colors.warning : colors.textMuted}
              strokeWidth={2.4}
            />
            <Text
              style={[
                styles.headerStreakText,
                streakCount > 0 && { color: colors.text },
              ]}>
              {streakCount}d streak
            </Text>
          </View>

          <TactilePressable
            onPress={() => setSearchOpen(true)}
            hitSlop={8}
            accessibilityLabel="Search transactions"
            style={styles.iconBtn}>
            <Search size={17} color={colors.text} strokeWidth={2} />
          </TactilePressable>

          <TactilePressable
            onPress={toggleHideAmounts}
            hitSlop={8}
            accessibilityLabel={state.hideAmounts ? 'Show amounts' : 'Hide amounts'}
            style={styles.iconBtn}>
            {state.hideAmounts ? (
              <EyeOff size={17} color={colors.text} strokeWidth={2} />
            ) : (
              <Eye size={17} color={colors.text} strokeWidth={2} />
            )}
          </TactilePressable>

          <TactilePressable
            onPress={toggleReminders}
            hitSlop={8}
            accessibilityLabel={state.remindersEnabled ? 'Mute reminders' : 'Enable reminders'}
            style={styles.iconBtn}>
            {state.remindersEnabled ? (
              <Bell size={17} color={colors.text} strokeWidth={2} />
            ) : (
              <BellOff size={17} color={colors.textMuted} strokeWidth={2} />
            )}
          </TactilePressable>

          <TactilePressable
            onPress={() => router.push('/more' as Href)}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="More settings, accounts, and tools"
            style={styles.moreBtn}>
            <Menu size={15} color={colors.invertedText} strokeWidth={2.4} />
            <Text style={styles.moreBtnText}>More</Text>
          </TactilePressable>
        </View>
      </View>

      {showGuidePrompt && (
        <View style={styles.guideCard}>
          <View style={styles.guideCardTop}>
            <View style={styles.guideTitleRow}>
              <HelpCircle size={16} color={colors.text} strokeWidth={2.2} />
              <Text style={styles.guideTitle}>Need a guide?</Text>
            </View>
            <TactilePressable
              onPress={markAppTourSeen}
              hitSlop={10}
              accessibilityLabel="Dismiss guide prompt"
              style={styles.guideCloseBtn}>
              <X size={15} color={colors.textMuted} strokeWidth={2.2} />
            </TactilePressable>
          </View>
          <Text style={styles.guideBody}>
            Take a quick 20-second tour of Quick Tap, budgets, and offline privacy.
          </Text>
          <View style={styles.guideActions}>
            <TactilePressable
              onPress={() => {
                markAppTourSeen();
                router.push('/guide');
              }}
              haptic="medium"
              style={styles.guidePrimaryBtn}>
              <Text style={styles.guidePrimaryText}>Yes, give me a tour</Text>
            </TactilePressable>
            <TactilePressable
              onPress={markAppTourSeen}
              haptic="selection"
              style={styles.guideSkipBtn}>
              <Text style={styles.guideSkipText}>Skip</Text>
            </TactilePressable>
          </View>
        </View>
      )}

      {/* Hero Balance Card */}
      <View style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <Text style={styles.heroLabel}>TOTAL STASH</Text>
          <View style={styles.offlineBadgeGroup}>
            <View style={styles.offlinePill}>
              <Text style={styles.offlinePillText}>LOCAL ONLY</Text>
            </View>
            <HelpTooltipButton
              title="100% Local & Private"
              body="All your wallets, transactions, and budgets stay strictly on this device. There are zero servers, no cloud sync, and no bank logins."
              accessibilityLabel="Explain Local Only badge"
              size={13}
            />
          </View>
        </View>

        <Animated.Text style={[styles.heroBalance, balanceAnimatedStyle]} selectable>
          {formatMinorUnits(totalBalanceMinor, state.currencyCode, {
            hidden: state.hideAmounts,
          })}
        </Animated.Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.walletPillsRow}>
          {state.wallets.map((wallet) => (
            <TactilePressable
              key={wallet.id}
              haptic="selection"
              onPress={() => setSelectedWallet(wallet)}
              style={styles.walletChip}>
              <WalletIcon type={wallet.type} size={13} color={colors.textMuted} />
              <Text style={styles.walletChipName}>{wallet.name}</Text>
              <Text style={styles.walletChipAmount} selectable>
                {formatMinorUnits(wallet.balanceMinor, state.currencyCode, {
                  hidden: state.hideAmounts,
                  omitDecimalsIfZero: true,
                })}
              </Text>
            </TactilePressable>
          ))}
        </ScrollView>
      </View>

      {/* Today's Vibe / Mini Budget Strip */}
      <View style={styles.vibeCard}>
        <View style={styles.vibeRow}>
          <View style={styles.vibeCol}>
            <Text style={styles.vibeLabel}>
              Spent today{state.monthlyBudgetMinor > 0 ? ` (${todayBudgetPct}%)` : ''}
            </Text>
            <Text style={styles.vibeValue} selectable>
              {formatMinorUnits(todaySpentMinor, state.currencyCode, {
                hidden: state.hideAmounts,
                omitDecimalsIfZero: true,
              })}
            </Text>
          </View>

          <View style={[styles.vibeCol, styles.vibeColRight]}>
            <Text style={styles.vibeLabel}>
              {isOverBudget ? 'Over monthly limit' : 'Monthly limit left'}
              {state.monthlyBudgetMinor > 0 ? ` (${budgetUsedPct}%)` : ''}
            </Text>
            <Text
              style={[
                styles.vibeValue,
                isOverBudget && { color: colors.danger },
                isNearBudget && { color: colors.warning },
              ]}
              selectable>
              {formatMinorUnits(budgetLeftMinor, state.currencyCode, {
                hidden: state.hideAmounts,
                omitDecimalsIfZero: true,
              })}
            </Text>
          </View>
        </View>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${Math.round(budgetRatio * 100)}%`, backgroundColor: budgetBarColor },
            ]}
          />
        </View>

        {/* Habit Row: No-Spend Day & Achievement Badge */}
        <View style={styles.habitRow}>
          <TactilePressable
            haptic="selection"
            onPress={handleToggleNoSpend}
            style={[styles.habitPill, isNoSpendToday && styles.habitPillActive]}>
            <CalendarCheck
              size={13}
              color={isNoSpendToday ? colors.invertedText : colors.textMuted}
            />
            <Text style={[styles.habitText, isNoSpendToday && styles.habitTextActive]}>
              {isNoSpendToday ? 'No-Spend ✓' : 'No-Spend Day'}
            </Text>
          </TactilePressable>

          {noSpendTotalCount > 0 && (
            <View style={styles.achievementPill}>
              <Award size={13} color={colors.positive} strokeWidth={2.2} />
              <Text style={styles.achievementText}>
                {noSpendTotalCount} No-Spend {noSpendTotalCount === 1 ? 'Day' : 'Days'}
              </Text>
            </View>
          )}

          {missedYesterdayKey && (
            <TactilePressable
              haptic="selection"
              onPress={() => forgiveStreakDay(missedYesterdayKey)}
              style={styles.forgivePill}>
              <Text style={styles.forgiveText}>Repair yesterday</Text>
            </TactilePressable>
          )}
        </View>
      </View>

      {activeRecurringRules.length > 0 && (
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionTitleRow}>
              <CalendarClock size={14} color={colors.text} strokeWidth={2.2} />
              <Text style={styles.sectionHeading}>RECURRING &amp; BILLS</Text>
            </View>
            <Text style={styles.sectionHint}>One-tap mark</Text>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.favoritesStrip}>
            {activeRecurringRules.map((rule) => {
              const isIncome = rule.type === 'income';
              const accentColor = isIncome ? colors.positive : colors.danger;
              const accentBg = isIncome ? colors.positiveBg : colors.dangerBg;
              return (
                <View
                  key={rule.id}
                  style={[
                    styles.recurringChip,
                    { borderColor: accentColor, backgroundColor: accentBg },
                  ]}>
                  <View style={styles.recurringMeta}>
                    <Text style={[styles.favLabel, { color: accentColor }]} numberOfLines={1}>
                      {rule.title}
                    </Text>
                    <Text style={[styles.favAmount, { color: accentColor }]}>
                      {formatMinorUnits(rule.amountMinor, state.currencyCode, {
                        hidden: state.hideAmounts,
                        omitDecimalsIfZero: true,
                      })}{' '}
                      • {rule.nextDueDate}
                    </Text>
                  </View>
                  <TactilePressable
                    haptic="medium"
                    onPress={() => markRecurringPaid(rule.id)}
                    style={[styles.markPaidBtn, { backgroundColor: accentColor }]}>
                    <Check size={12} color={colors.invertedText} strokeWidth={2.8} />
                    <Text style={styles.markPaidText}>
                      {isIncome ? 'Mark Received' : 'Mark Paid'}
                    </Text>
                  </TactilePressable>
                </View>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Quick Favorites Row */}
      <View style={styles.sectionBlock}>
        <View style={styles.sectionHeaderRow}>
          <View style={styles.sectionTitleRow}>
            <Zap size={14} color={colors.text} strokeWidth={2.4} />
            <Text style={styles.sectionHeading}>QUICK TAP</Text>
            <HelpTooltipButton
              title="Quick Tap"
              body="Tap any chip to log a frequent spend in one tap. Long-press to tweak the amount first, or tap Add to pin more categories."
              accessibilityLabel="Explain Quick Tap"
              size={13}
            />
          </View>
          <TactilePressable
            onPress={() => router.push('/categories' as Href)}
            hitSlop={8}
            style={styles.manageQuickBtn}>
            <Plus size={12} color={colors.invertedText} strokeWidth={2.6} />
            <Text style={styles.manageQuickText}>Manage</Text>
          </TactilePressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.favoritesStrip}>
          {state.favorites.map((fav) => {
            const cat = state.categories.find((c) => c.id === fav.categoryId);
            return (
              <TactilePressable
                key={fav.id}
                haptic="medium"
                onPress={() => handleQuickFavorite(fav)}
                onLongPress={() =>
                  openQuickAdd({
                    type: fav.type ?? 'expense',
                    categoryId: fav.categoryId,
                    amountMinor: fav.amountMinor,
                    note: fav.label,
                    tags: fav.tags,
                  })
                }
                style={styles.favChip}>
                <CategoryIcon
                  categoryId={fav.categoryId}
                  category={cat}
                  size={15}
                  color={colors.text}
                />
                <Text style={styles.favLabel}>{fav.label}</Text>
                <Text style={styles.favAmount}>
                  {formatMinorUnits(fav.amountMinor, state.currencyCode, {
                    hidden: state.hideAmounts,
                    omitDecimalsIfZero: true,
                  })}
                </Text>
              </TactilePressable>
            );
          })}
        </ScrollView>
      </View>

      <View style={styles.feedHeader}>
        <Text style={styles.sectionHeading}>RECENT MOVES</Text>
        {state.transactions.length > 0 && (
          <Text style={styles.sectionHint}>→ Duplicate • ← Delete</Text>
        )}
      </View>
    </View>
  );

  const handleEditTx = useCallback(
    (tx: Transaction) => openQuickAdd({ editingTransaction: tx }),
    [openQuickAdd]
  );

  const keyExtractor = useCallback((item: Transaction) => item.id, []);

  const renderSectionHeader = useCallback(
    ({ section }: { section: TransactionSection }) => (
      <Text style={styles.dayHeader}>{section.title}</Text>
    ),
    [styles.dayHeader]
  );

  const renderItem = useCallback(
    ({ item }: { item: Transaction }) => (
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
          onEdit={handleEditTx}
          onDelete={deleteTransaction}
          onDuplicate={duplicateTransaction}
        />
      </View>
    ),
    [
      deleteTransaction,
      duplicateTransaction,
      handleEditTx,
      state.categories,
      state.currencyCode,
      state.hideAmounts,
      styles.rowWrap,
      walletNameMap,
    ]
  );

  const renderEmpty = useCallback(
    () => (
      <View style={styles.emptyCard}>
        <Image
          source={require('@/images/app-icon-logo-icon-transparent-white.png')}
          style={styles.emptyLogo}
          contentFit="contain"
          cachePolicy="memory-disk"
        />
        <Text style={styles.emptyTitle}>Nothing logged yet</Text>
        <Text style={styles.emptyBody}>
          Tap the big <Text style={styles.emptyBold}>+</Text> below or hit a quick-tap chip above to
          drop your first spend.
        </Text>
        <TactilePressable
          onPress={() => openQuickAdd()}
          style={styles.emptyCta}
          haptic="light">
          <Text style={styles.emptyCtaText}>Log a spend</Text>
        </TactilePressable>
      </View>
    ),
    [openQuickAdd, styles.emptyBold, styles.emptyBody, styles.emptyCard, styles.emptyCta, styles.emptyCtaText, styles.emptyLogo, styles.emptyTitle]
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.sm }]}>
      <SectionList
        sections={sections}
        keyExtractor={keyExtractor}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        renderSectionHeader={renderSectionHeader}
        renderItem={renderItem}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        initialNumToRender={12}
        maxToRenderPerBatch={10}
        windowSize={7}
        removeClippedSubviews={process.env.EXPO_OS === 'android'}
        contentContainerStyle={styles.listContent}
      />

      {noSpendToast && !lastDeletedTransaction && (
        <View style={styles.achievementToast} pointerEvents="none">
          <Award size={15} color={colors.invertedText} strokeWidth={2.4} />
          <Text style={styles.achievementToastText}>{noSpendToast}</Text>
        </View>
      )}

      {lastDeletedTransaction && (
        <View style={styles.undoToast}>
          <Text style={styles.undoText}>Moved to Trash (30d)</Text>
          <TactilePressable
            onPress={undoDeleteTransaction}
            haptic="selection"
            style={styles.undoBtn}>
            <RotateCcw size={14} color={colors.invertedText} strokeWidth={2.4} />
            <Text style={styles.undoBtnText}>Undo</Text>
          </TactilePressable>
        </View>
      )}

      <SearchSheet
        visible={searchOpen}
        onClose={() => setSearchOpen(false)}
        onEdit={(tx) => openQuickAdd({ editingTransaction: tx })}
      />

      <AccountDetailSheet
        wallet={selectedWallet}
        onClose={() => setSelectedWallet(null)}
      />
    </View>
  );
}

const createStyles = (colors: AppColors, typography: AppTypography) =>
  StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.black,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  headerContent: {
    gap: spacing.lg,
    marginBottom: spacing.sm,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    rowGap: spacing.sm,
    columnGap: spacing.sm,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 1,
  },
  brandTextWrap: {
    flexShrink: 1,
  },
  brandIconWrap: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: '#0B0D12',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 3,
  },
  brandIcon: {
    width: '100%',
    height: '100%',
  },
  brandName: {
    fontFamily: fontFamily.bold,
    fontSize: 16,
    color: colors.text,
    letterSpacing: -0.3,
  },
  greetingText: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: colors.textMuted,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 'auto',
  },
  headerStreakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 34,
    paddingHorizontal: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  headerStreakPillActive: {
    borderColor: colors.borderStrong,
    backgroundColor: colors.cardElevated,
  },
  headerStreakText: {
    fontFamily: fontFamily.bold,
    fontSize: 11,
    fontVariant: ['tabular-nums'],
    color: colors.textMuted,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minHeight: 38,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
  },
  moreBtnText: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    color: colors.invertedText,
  },
  guideCard: {
    backgroundColor: colors.cardElevated,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.md,
    gap: spacing.sm,
  },
  guideCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  guideTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  guideTitle: {
    fontFamily: fontFamily.bold,
    fontSize: 15,
    color: colors.text,
  },
  guideCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideBody: {
    fontFamily: fontFamily.regular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.textMuted,
  },
  guideActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 2,
  },
  guidePrimaryBtn: {
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guidePrimaryText: {
    fontFamily: fontFamily.bold,
    fontSize: 13,
    color: colors.invertedText,
  },
  guideSkipBtn: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guideSkipText: {
    fontFamily: fontFamily.semibold,
    fontSize: 13,
    color: colors.textMuted,
  },
  heroCard: {
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg,
    gap: spacing.md,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroLabel: {
    ...typography.micro,
    letterSpacing: 1,
  },
  offlineBadgeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  offlinePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.border,
  },
  offlinePillText: {
    fontFamily: fontFamily.semibold,
    fontSize: 10,
    letterSpacing: 0.6,
    color: colors.textMuted,
  },
  heroBalance: {
    ...typography.amountHero,
  },
  walletPillsRow: {
    gap: spacing.sm,
  },
  walletChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.black,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    minHeight: 36,
  },
  walletChipName: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.textMuted,
  },
  walletChipAmount: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    color: colors.text,
  },
  vibeCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    padding: spacing.md,
    gap: spacing.sm,
  },
  vibeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  vibeCol: {
    gap: 2,
  },
  vibeColRight: {
    alignItems: 'flex-end',
  },
  vibeLabel: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.textMuted,
  },
  vibeValue: {
    ...typography.amountMd,
  },
  progressTrack: {
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.text,
  },
  sectionBlock: {
    gap: spacing.sm,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionHeading: {
    ...typography.micro,
    letterSpacing: 0.9,
  },
  sectionHint: {
    fontFamily: fontFamily.regular,
    fontSize: 11,
    color: colors.textSubtle,
  },
  favoritesStrip: {
    gap: spacing.sm,
  },
  favChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  favLabel: {
    fontFamily: fontFamily.semibold,
    fontSize: 13,
    color: colors.text,
  },
  favAmount: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    color: colors.textMuted,
  },
  feedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.xs,
  },
  dayHeader: {
    fontFamily: fontFamily.semibold,
    fontSize: 13,
    color: colors.textMuted,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  rowWrap: {
    marginBottom: spacing.sm,
  },
  emptyCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  emptyLogo: {
    width: 48,
    height: 48,
    marginBottom: spacing.xs,
    opacity: 0.9,
  },
  emptyTitle: {
    ...typography.h3,
  },
  emptyBody: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
  emptyBold: {
    fontFamily: fontFamily.bold,
    color: colors.text,
  },
  emptyCta: {
    marginTop: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCtaText: {
    fontFamily: fontFamily.bold,
    fontSize: 14,
    color: colors.invertedText,
  },
  undoToast: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.md,
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.pill,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.5)',
  },
  undoText: {
    fontFamily: fontFamily.medium,
    fontSize: 14,
    color: colors.text,
  },
  undoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
  },
  undoBtnText: {
    fontFamily: fontFamily.bold,
    fontSize: 13,
    color: colors.invertedText,
  },
  flex: {
    flex: 1,
  },
  habitRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: 2,
  },
  habitPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 32,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.black,
    borderWidth: 1,
    borderColor: colors.border,
  },
  habitPillActive: {
    backgroundColor: colors.invertedBg,
    borderColor: colors.invertedBg,
  },
  habitText: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    color: colors.textMuted,
  },
  habitTextActive: {
    color: colors.invertedText,
  },
  achievementPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 32,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.positiveBg,
    borderWidth: 1,
    borderColor: colors.positive,
  },
  achievementText: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    color: colors.positive,
  },
  achievementToast: {
    position: 'absolute',
    alignSelf: 'center',
    bottom: spacing.md,
    backgroundColor: colors.invertedBg,
    borderRadius: radius.pill,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
  },
  achievementToastText: {
    fontFamily: fontFamily.bold,
    fontSize: 13,
    color: colors.invertedText,
  },
  forgivePill: {
    minHeight: 32,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.warningBg,
    justifyContent: 'center',
  },
  forgiveText: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    color: colors.warning,
  },
  dueBillBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  dueBillTitle: {
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    color: colors.text,
  },
  dueBillSub: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    color: colors.textMuted,
  },
  recurringChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  recurringMeta: {
    gap: 2,
    maxWidth: 150,
  },
  manageQuickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 28,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
  },
  manageQuickText: {
    fontFamily: fontFamily.bold,
    fontSize: 11,
    color: colors.invertedText,
  },
  markPaidBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 32,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
    justifyContent: 'center',
  },
  markPaidText: {
    fontFamily: fontFamily.bold,
    fontSize: 11,
    color: colors.invertedText,
  },
});
