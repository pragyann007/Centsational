import * as Haptics from 'expo-haptics';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Download,
  Plus,
  X,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, G, LinearGradient, Path, Polyline, Stop } from 'react-native-svg';

import { CategoryIcon } from '@/components/category-icon';
import { ExportSheet } from '@/components/export-sheet';
import { useQuickAdd } from '@/components/quick-add-sheet';
import { TactilePressable } from '@/components/tactile-pressable';
import { getCategoryMeta } from '@/constants/categories';
import { toLocalDateKey, useAppStore } from '@/store/app-store';
import { type AppColors, type AppTypography, fontFamily, radius, spacing } from '@/theme';
import { useAppTheme, useThemedStyles } from '@/theme/use-app-theme';
import type { CategoryId, Transaction } from '@/types/finance';
import {
  aggregatePeriodStats,
  buildCalendarMonthGrid,
  computeNetWorthTrend,
  filterTransactionsInRange,
  getPeriodRange,
  getPreviousPeriodRange,
  parseLocalDateKey,
  shiftAnchorDate,
  type StatsPeriod,
} from '@/utils/analytics';
import { formatMinorUnits } from '@/utils/money';

const RED_SHADES = ['#F87171', '#EF4444', '#DC2626', '#FCA5A5', '#B91C1C', '#991B1B'];
const WEEKDAY_HEADERS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const PERIOD_OPTIONS: { id: StatsPeriod; label: string }[] = [
  { id: 'daily', label: 'Daily' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
  { id: 'custom', label: 'Custom' },
];

function formatCompactNet(amountMinor: number, currencyCode: string, hidden: boolean): string {
  if (hidden) return '***';
  const abs = Math.abs(amountMinor);
  if (abs === 0) return '';
  const isNeg = amountMinor < 0;
  const prefix = isNeg ? '-' : '+';
  // Divide by 100 for standard 2-decimal currencies, 1 for JPY
  const divisor = currencyCode === 'JPY' ? 1 : 100;
  const major = abs / divisor;
  if (major >= 1000) {
    return `${prefix}${(major / 1000).toFixed(major >= 10000 ? 0 : 1)}k`;
  }
  return `${prefix}${Math.round(major)}`;
}

export function StatsScreen() {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { state, totalBalanceMinor } = useAppStore();
  const { openQuickAdd } = useQuickAdd();

  const [period, setPeriod] = useState<StatsPeriod>('monthly');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [customStartKey, setCustomStartKey] = useState<string>(() => {
    const now = new Date();
    return toLocalDateKey(new Date(now.getFullYear(), now.getMonth(), 1));
  });
  const [customEndKey, setCustomEndKey] = useState<string>(() => toLocalDateKey(new Date()));
  const [selectedDayKey, setSelectedDayKey] = useState<string>(() => toLocalDateKey(new Date()));
  const [selectedCategoryId, setSelectedCategoryId] = useState<CategoryId | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  const walletNameMap = useMemo(
    () => new Map(state.wallets.map((w) => [w.id, w.name])),
    [state.wallets]
  );

  const currentRange = useMemo(
    () => getPeriodRange(period, anchorDate, customStartKey, customEndKey),
    [anchorDate, customEndKey, customStartKey, period]
  );

  const prevRange = useMemo(
    () => getPreviousPeriodRange(period, anchorDate, customStartKey, customEndKey),
    [anchorDate, customEndKey, customStartKey, period]
  );

  const currentTx = useMemo(
    () => filterTransactionsInRange(state.transactions, currentRange.startDate, currentRange.endDate),
    [currentRange.endDate, currentRange.startDate, state.transactions]
  );

  const prevTx = useMemo(
    () => filterTransactionsInRange(state.transactions, prevRange.startDate, prevRange.endDate),
    [prevRange.endDate, prevRange.startDate, state.transactions]
  );

  const stats = useMemo(() => aggregatePeriodStats(currentTx), [currentTx]);
  const prevStats = useMemo(() => aggregatePeriodStats(prevTx), [prevTx]);

  const dailyAverageExpenseMinor = useMemo(() => {
    const ms = Math.max(1, currentRange.endDate.getTime() - currentRange.startDate.getTime());
    const days = Math.max(1, Math.round(ms / (24 * 60 * 60 * 1000)));
    return Math.round(stats.totalExpenseMinor / days);
  }, [currentRange.endDate, currentRange.startDate, stats.totalExpenseMinor]);

  const calendarCells = useMemo(() => {
    if (period !== 'calendar') return [];
    return buildCalendarMonthGrid(
      anchorDate,
      state.transactions,
      state.habits.noSpendDates,
      state.habits.forgivenDates
    );
  }, [anchorDate, period, state.habits.forgivenDates, state.habits.noSpendDates, state.transactions]);

  const selectedDayTransactions = useMemo(() => {
    if (period !== 'calendar') return [];
    return state.transactions
      .filter((tx) => toLocalDateKey(new Date(tx.createdAt)) === selectedDayKey)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [period, selectedDayKey, state.transactions]);

  const selectedDayCell = useMemo(
    () => calendarCells.find((c) => c.dateKey === selectedDayKey),
    [calendarCells, selectedDayKey]
  );

  const netWorthTrend = useMemo(
    () =>
      computeNetWorthTrend(
        state.transactions,
        totalBalanceMinor,
        currentRange.startDate,
        currentRange.endDate,
        8
      ),
    [currentRange.endDate, currentRange.startDate, state.transactions, totalBalanceMinor]
  );

  const selectedCategoryItem = useMemo(
    () => stats.byCategory.find((c) => c.categoryId === selectedCategoryId) ?? null,
    [selectedCategoryId, stats.byCategory]
  );

  const handleSelectPeriod = (next: StatsPeriod) => {
    if (process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android') {
      Haptics.selectionAsync().catch(() => {});
    }
    setPeriod(next);
    setSelectedCategoryId(null);
  };

  const handleStepPeriod = (delta: -1 | 1) => {
    if (process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android') {
      Haptics.selectionAsync().catch(() => {});
    }
    setAnchorDate((prev) => shiftAnchorDate(period, prev, delta));
    setSelectedCategoryId(null);
  };

  const handleSelectCategory = (catId: CategoryId) => {
    if (process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android') {
      Haptics.selectionAsync().catch(() => {});
    }
    setSelectedCategoryId((prev) => (prev === catId ? null : catId));
  };

  const handleAddForSelectedDay = () => {
    const parsed = parseLocalDateKey(selectedDayKey);
    const target = parsed ?? new Date();
    // Preserve noon local time so timezone offsets never shift the day
    target.setHours(12, 0, 0, 0);
    openQuickAdd({ createdAt: target.toISOString() });
  };

  // Donut geometry
  const donutSize = 144;
  const strokeWidth = 16;
  const donutPad = 4;
  const donutCenterCoord = donutSize / 2;
  const r = (donutSize - strokeWidth - donutPad * 2) / 2;
  const circumference = 2 * Math.PI * r;

  const donutSegments = useMemo(() => {
    const top = stats.byCategory.slice(0, 6);
    return top.reduce<
      {
        categoryId: CategoryId;
        color: string;
        segLength: number;
        dashOffset: number;
      }[]
    >((acc, item, idx) => {
      const prevOffset =
        acc.length === 0
          ? 0
          : -acc[acc.length - 1].dashOffset + acc[acc.length - 1].segLength;
      const pct = stats.totalExpenseMinor > 0 ? item.amountMinor / stats.totalExpenseMinor : 0;
      const segLength = pct * circumference;
      return [
        ...acc,
        {
          categoryId: item.categoryId,
          color: RED_SHADES[idx % RED_SHADES.length],
          segLength,
          dashOffset: -prevOffset,
        },
      ];
    }, []);
  }, [circumference, stats.byCategory, stats.totalExpenseMinor]);

  const maxFlow = Math.max(1, stats.totalIncomeMinor, stats.totalExpenseMinor);
  const maxPeriodCompare = Math.max(1, stats.totalExpenseMinor, prevStats.totalExpenseMinor);
  const spendOfIncomePct =
    stats.totalIncomeMinor > 0
      ? Math.round((stats.totalExpenseMinor / stats.totalIncomeMinor) * 100)
      : null;
  const periodDeltaPct =
    prevStats.totalExpenseMinor > 0
      ? Math.round(
          ((stats.totalExpenseMinor - prevStats.totalExpenseMinor) / prevStats.totalExpenseMinor) *
            100
        )
      : null;

  // Net worth SVG chart geometry
  const trendWidth = 290;
  const trendHeight = 84;
  const trendGeometry = useMemo(() => {
    if (netWorthTrend.length < 2) {
      return { linePoints: '', areaPath: '', minVal: 0, maxVal: 0 };
    }
    const vals = netWorthTrend.map((p) => p.netWorthMinor);
    const minVal = Math.min(...vals);
    const maxVal = Math.max(...vals);
    const span = Math.max(1, maxVal - minVal);
    const padY = 8;
    const usableH = trendHeight - padY * 2;

    const coords = netWorthTrend.map((p, idx) => {
      const x = (idx / (netWorthTrend.length - 1)) * trendWidth;
      const y = padY + usableH - ((p.netWorthMinor - minVal) / span) * usableH;
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
    });

    const linePoints = coords.map((c) => `${c.x},${c.y}`).join(' ');
    const areaPath = `M 0,${trendHeight} L ${coords.map((c) => `${c.x},${c.y}`).join(' L ')} L ${trendWidth},${trendHeight} Z`;

    return { linePoints, areaPath, minVal, maxVal };
  }, [netWorthTrend]);

  const netWorthDeltaMinor =
    netWorthTrend.length >= 2
      ? netWorthTrend[netWorthTrend.length - 1].netWorthMinor - netWorthTrend[0].netWorthMinor
      : 0;

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.md, paddingBottom: spacing.xxxl },
      ]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>Stats</Text>
          <Text style={styles.subtitle}>Where your cash actually went</Text>
        </View>

        <TactilePressable
          haptic="light"
          onPress={() => setExportOpen(true)}
          style={styles.exportPill}>
          <Download size={14} color={colors.invertedText} strokeWidth={2.4} />
          <Text style={styles.exportPillText}>Export</Text>
        </TactilePressable>
      </View>

      {/* Period Selector */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.periodStrip}>
        {PERIOD_OPTIONS.map((opt) => {
          const active = period === opt.id;
          return (
            <TactilePressable
              key={opt.id}
              haptic="selection"
              onPress={() => handleSelectPeriod(opt.id)}
              style={[styles.periodPill, active && styles.periodPillActive]}>
              <Text style={[styles.periodText, active && styles.periodTextActive]}>
                {opt.label}
              </Text>
            </TactilePressable>
          );
        })}
      </ScrollView>

      {/* Period Stepper or Custom Date Range */}
      {period === 'custom' ? (
        <View style={styles.customRangeCard}>
          <View style={styles.customField}>
            <Text style={styles.customLabel}>FROM</Text>
            <TextInput
              value={customStartKey}
              onChangeText={setCustomStartKey}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.textSubtle}
              style={styles.customInput}
            />
          </View>
          <View style={styles.customField}>
            <Text style={styles.customLabel}>TO</Text>
            <TextInput
              value={customEndKey}
              onChangeText={setCustomEndKey}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={colors.textSubtle}
              style={styles.customInput}
            />
          </View>
        </View>
      ) : (
        <View style={styles.stepperRow}>
          <TactilePressable
            haptic="selection"
            onPress={() => handleStepPeriod(-1)}
            style={styles.stepBtn}
            hitSlop={8}>
            <ChevronLeft size={16} color={colors.text} strokeWidth={2.2} />
          </TactilePressable>
          <View style={styles.stepLabelWrap}>
            <CalendarIcon size={13} color={colors.textMuted} strokeWidth={2} />
            <Text style={styles.stepLabel}>{currentRange.label}</Text>
          </View>
          <TactilePressable
            haptic="selection"
            onPress={() => handleStepPeriod(1)}
            style={styles.stepBtn}
            hitSlop={8}>
            <ChevronRight size={16} color={colors.text} strokeWidth={2.2} />
          </TactilePressable>
        </View>
      )}

      {/* Calendar Grid Mode */}
      {period === 'calendar' && (
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardEyebrow}>CALENDAR LEDGER</Text>
            <Text style={styles.trendHint}>Tap a day to inspect</Text>
          </View>

          <View style={styles.weekdayRow}>
            {WEEKDAY_HEADERS.map((d, i) => (
              <Text key={`${d}-${i}`} style={styles.weekdayText}>
                {d}
              </Text>
            ))}
          </View>

          <View style={styles.calendarGrid}>
            {calendarCells.map((cell) => {
              const isSelected = cell.dateKey === selectedDayKey;
              const compactNet = formatCompactNet(
                cell.netMinor,
                state.currencyCode,
                state.hideAmounts
              );
              return (
                <TactilePressable
                  key={cell.dateKey}
                  haptic="selection"
                  onPress={() => setSelectedDayKey(cell.dateKey)}
                  style={[
                    styles.dayCell,
                    !cell.inMonth && styles.dayCellMuted,
                    cell.isToday && styles.dayCellToday,
                    isSelected && styles.dayCellSelected,
                  ]}>
                  <View style={styles.dayTopRow}>
                    <Text
                      style={[
                        styles.dayNum,
                        !cell.inMonth && styles.dayNumMuted,
                        isSelected && styles.dayNumSelected,
                      ]}>
                      {cell.dayNum}
                    </Text>
                    {cell.isNoSpend && (
                      <View
                        style={[
                          styles.noSpendDot,
                          isSelected && { backgroundColor: colors.invertedText },
                        ]}
                      />
                    )}
                  </View>
                  <Text
                    style={[
                      styles.dayNet,
                      cell.netMinor > 0 && { color: colors.positive },
                      cell.netMinor < 0 && { color: colors.textSecondary },
                      isSelected && { color: colors.invertedText },
                    ]}
                    numberOfLines={1}>
                    {compactNet}
                  </Text>
                </TactilePressable>
              );
            })}
          </View>

          {/* Selected Day Drawer */}
          <View style={styles.dayDetailBox}>
            <View style={styles.dayDetailHeader}>
              <View>
                <Text style={styles.dayDetailTitle}>{selectedDayKey}</Text>
                <Text style={styles.dayDetailSub}>
                  {selectedDayCell?.isNoSpend ? 'No-Spend Day • ' : ''}
                  {selectedDayTransactions.length}{' '}
                  {selectedDayTransactions.length === 1 ? 'entry' : 'entries'}
                </Text>
              </View>
              <TactilePressable
                haptic="light"
                onPress={handleAddForSelectedDay}
                style={styles.addDayBtn}>
                <Plus size={13} color={colors.invertedText} strokeWidth={2.5} />
                <Text style={styles.addDayBtnText}>Add</Text>
              </TactilePressable>
            </View>

            {selectedDayTransactions.length === 0 ? (
              <Text style={styles.emptyNote}>No transactions logged on this date.</Text>
            ) : (
              <View style={styles.drillList}>
                {selectedDayTransactions.map((tx) => (
                  <DrillTransactionRow
                    key={tx.id}
                    tx={tx}
                    categories={state.categories}
                    currencyCode={state.currencyCode}
                    walletName={walletNameMap.get(tx.walletId) ?? 'Wallet'}
                    hideAmounts={state.hideAmounts}
                    onPress={() => openQuickAdd({ editingTransaction: tx })}
                  />
                ))}
              </View>
            )}
          </View>
        </View>
      )}

      {/* Income vs Expense + Period Comparison */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardEyebrow}>
            INCOME VS SPEND{spendOfIncomePct !== null ? ` (${spendOfIncomePct}% spent)` : ''}
          </Text>
          <Text
            style={[
              styles.netText,
              stats.netMinor < 0 ? { color: colors.danger } : { color: colors.positive },
            ]}
            selectable>
            Net{' '}
            {formatMinorUnits(stats.netMinor, state.currencyCode, {
              showSign: true,
              hidden: state.hideAmounts,
              omitDecimalsIfZero: true,
            })}
          </Text>
        </View>

        <View style={styles.flowRow}>
          <Text style={[styles.flowLabel, { color: colors.positive }]}>In</Text>
          <View style={styles.flowTrack}>
            <View
              style={[
                styles.flowFillIncome,
                { width: `${Math.round((stats.totalIncomeMinor / maxFlow) * 100)}%` },
              ]}
            />
          </View>
          <Text style={[styles.flowAmount, { color: colors.positive }]} selectable>
            {formatMinorUnits(stats.totalIncomeMinor, state.currencyCode, {
              hidden: state.hideAmounts,
              omitDecimalsIfZero: true,
            })}
          </Text>
        </View>

        <View style={styles.flowRow}>
          <Text style={[styles.flowLabel, { color: colors.danger }]}>Out</Text>
          <View style={styles.flowTrack}>
            <View
              style={[
                styles.flowFillExpense,
                { width: `${Math.round((stats.totalExpenseMinor / maxFlow) * 100)}%` },
              ]}
            />
          </View>
          <Text style={[styles.flowAmount, { color: colors.danger }]} selectable>
            {formatMinorUnits(stats.totalExpenseMinor, state.currencyCode, {
              hidden: state.hideAmounts,
              omitDecimalsIfZero: true,
            })}
          </Text>
        </View>

        {/* Period-over-Period Comparison */}
        <View style={styles.compareDivider} />
        <View style={styles.cardHeader}>
          <Text style={styles.cardEyebrow}>
            VS PREVIOUS PERIOD
            {periodDeltaPct !== null
              ? ` (${periodDeltaPct > 0 ? '+' : ''}${periodDeltaPct}%)`
              : ''}
          </Text>
          <Text style={styles.trendHint}>
            Avg/day{' '}
            {formatMinorUnits(dailyAverageExpenseMinor, state.currencyCode, {
              hidden: state.hideAmounts,
              omitDecimalsIfZero: true,
            })}
          </Text>
        </View>

        <View style={styles.flowRow}>
          <Text style={styles.compareLabel}>Now</Text>
          <View style={styles.flowTrack}>
            <View
              style={[
                styles.flowFillExpense,
                { width: `${Math.round((stats.totalExpenseMinor / maxPeriodCompare) * 100)}%` },
              ]}
            />
          </View>
          <Text style={styles.flowAmount}>
            {formatMinorUnits(stats.totalExpenseMinor, state.currencyCode, {
              hidden: state.hideAmounts,
              omitDecimalsIfZero: true,
            })}
          </Text>
        </View>

        <View style={styles.flowRow}>
          <Text style={styles.compareLabel}>Prev</Text>
          <View style={styles.flowTrack}>
            <View
              style={[
                styles.flowFillMuted,
                {
                  width: `${Math.round((prevStats.totalExpenseMinor / maxPeriodCompare) * 100)}%`,
                },
              ]}
            />
          </View>
          <Text style={styles.flowAmountMuted}>
            {formatMinorUnits(prevStats.totalExpenseMinor, state.currencyCode, {
              hidden: state.hideAmounts,
              omitDecimalsIfZero: true,
            })}
          </Text>
        </View>
      </View>

      {/* Interactive Category Breakdown Donut + Drill-Down */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardEyebrow}>CATEGORY BREAKDOWN</Text>
          <Text style={styles.trendHint}>
            {selectedCategoryItem ? 'Tap again to clear' : 'Tap to drill down'}
          </Text>
        </View>

        {stats.byCategory.length === 0 ? (
          <Text style={styles.emptyNote}>
            No expenses in this period. Transfers &amp; IOUs stay out of spend charts.
          </Text>
        ) : (
          <View style={styles.donutSection}>
            <View style={[styles.donutWrap, { width: donutSize, height: donutSize }]}>
              <Svg
                width={donutSize}
                height={donutSize}
                viewBox={`0 0 ${donutSize} ${donutSize}`}>
                <Circle
                  cx={donutCenterCoord}
                  cy={donutCenterCoord}
                  r={r}
                  stroke={colors.border}
                  strokeWidth={strokeWidth}
                  fill="none"
                />
                <G rotation={-90} origin={`${donutCenterCoord}, ${donutCenterCoord}`}>
                  {donutSegments.map((seg) => {
                    const isDimmed =
                      selectedCategoryId !== null && selectedCategoryId !== seg.categoryId;
                    return (
                      <Circle
                        key={seg.categoryId}
                        cx={donutCenterCoord}
                        cy={donutCenterCoord}
                        r={r}
                        stroke={seg.color}
                        strokeOpacity={isDimmed ? 0.25 : 1}
                        strokeWidth={
                          selectedCategoryId === seg.categoryId ? strokeWidth + 3 : strokeWidth
                        }
                        strokeLinecap="butt"
                        strokeDasharray={`${seg.segLength} ${Math.max(0, circumference - seg.segLength)}`}
                        strokeDashoffset={seg.dashOffset}
                        fill="none"
                        onPress={() => handleSelectCategory(seg.categoryId)}
                      />
                    );
                  })}
                </G>
              </Svg>
              <View style={styles.donutCenter} pointerEvents="none">
                <Text style={styles.donutTotalLabel}>
                  {selectedCategoryItem
                    ? getCategoryMeta(selectedCategoryItem.categoryId, state.categories).label.toUpperCase()
                    : 'SPENT'}
                </Text>
                <Text style={styles.donutTotalVal} numberOfLines={1} adjustsFontSizeToFit>
                  {formatMinorUnits(
                    selectedCategoryItem
                      ? selectedCategoryItem.amountMinor
                      : stats.totalExpenseMinor,
                    state.currencyCode,
                    {
                      hidden: state.hideAmounts,
                      omitDecimalsIfZero: true,
                    }
                  )}
                </Text>
              </View>
            </View>

            <View style={styles.catList}>
              {stats.byCategory.map((item, idx) => {
                const cat = getCategoryMeta(item.categoryId, state.categories);
                const pct =
                  stats.totalExpenseMinor > 0
                    ? Math.round((item.amountMinor / stats.totalExpenseMinor) * 100)
                    : 0;
                const isSelected = selectedCategoryId === item.categoryId;
                return (
                  <TactilePressable
                    key={item.categoryId}
                    haptic="selection"
                    onPress={() => handleSelectCategory(item.categoryId)}
                    style={[styles.catRow, isSelected && styles.catRowActive]}>
                    <View
                      style={[
                        styles.catDot,
                        { backgroundColor: RED_SHADES[idx % RED_SHADES.length] },
                      ]}
                    />
                    <CategoryIcon
                      categoryId={item.categoryId}
                      category={cat}
                      size={14}
                      color={isSelected ? colors.text : colors.textMuted}
                    />
                    <Text style={styles.catName} numberOfLines={1}>
                      {cat.label}
                    </Text>
                    <Text style={styles.catPct}>{pct}%</Text>
                    <Text style={styles.catAmt} selectable>
                      {formatMinorUnits(item.amountMinor, state.currencyCode, {
                        hidden: state.hideAmounts,
                        omitDecimalsIfZero: true,
                      })}
                    </Text>
                  </TactilePressable>
                );
              })}
            </View>

            {/* Drill-Down Transactions */}
            {selectedCategoryItem && (
              <View style={styles.drillDrawer}>
                <View style={styles.dayDetailHeader}>
                  <Text style={styles.cardEyebrow}>
                    {getCategoryMeta(selectedCategoryItem.categoryId, state.categories).label.toUpperCase()} (
                    {selectedCategoryItem.transactions.length})
                  </Text>
                  <TactilePressable
                    haptic="selection"
                    onPress={() => setSelectedCategoryId(null)}
                    hitSlop={8}>
                    <X size={15} color={colors.textMuted} />
                  </TactilePressable>
                </View>
                <View style={styles.drillList}>
                  {selectedCategoryItem.transactions.map((tx) => (
                    <DrillTransactionRow
                      key={tx.id}
                      tx={tx}
                      categories={state.categories}
                      currencyCode={state.currencyCode}
                      walletName={walletNameMap.get(tx.walletId) ?? 'Wallet'}
                      hideAmounts={state.hideAmounts}
                      onPress={() => openQuickAdd({ editingTransaction: tx })}
                    />
                  ))}
                </View>
              </View>
            )}
          </View>
        )}
      </View>

      {/* Net-Worth / Asset Trend Line */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardEyebrow}>NET WORTH TREND</Text>
          <Text
            style={[
              styles.netText,
              netWorthDeltaMinor < 0 ? { color: colors.danger } : { color: colors.positive },
            ]}>
            {formatMinorUnits(netWorthDeltaMinor, state.currencyCode, {
              showSign: true,
              hidden: state.hideAmounts,
              omitDecimalsIfZero: true,
            })}
          </Text>
        </View>

        <View style={styles.trendHeaderRow}>
          <Text style={styles.trendCurrentVal} selectable>
            {formatMinorUnits(totalBalanceMinor, state.currencyCode, {
              hidden: state.hideAmounts,
              omitDecimalsIfZero: true,
            })}
          </Text>
          <Text style={styles.trendHint}>Current total</Text>
        </View>

        {trendGeometry.linePoints ? (
          <View style={styles.trendChartWrap}>
            <Svg
              width="100%"
              height={trendHeight}
              viewBox={`0 0 ${trendWidth} ${trendHeight}`}
              preserveAspectRatio="none">
              <Defs>
                <LinearGradient id="nwGrad" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor={colors.text} stopOpacity="0.18" />
                  <Stop offset="100%" stopColor={colors.text} stopOpacity="0" />
                </LinearGradient>
              </Defs>
              <Path d={trendGeometry.areaPath} fill="url(#nwGrad)" />
              <Polyline
                points={trendGeometry.linePoints}
                fill="none"
                stroke={colors.text}
                strokeWidth="2.2"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </Svg>
            <View style={styles.trendAxisRow}>
              <Text style={styles.trendAxisLabel}>{netWorthTrend[0]?.label}</Text>
              <Text style={styles.trendAxisLabel}>
                {netWorthTrend[Math.floor(netWorthTrend.length / 2)]?.label}
              </Text>
              <Text style={styles.trendAxisLabel}>
                {netWorthTrend[netWorthTrend.length - 1]?.label}
              </Text>
            </View>
          </View>
        ) : null}
      </View>

      <ExportSheet
        visible={exportOpen}
        onClose={() => setExportOpen(false)}
        initialRange={currentRange}
      />
    </ScrollView>
  );
}

interface DrillTransactionRowProps {
  tx: Transaction;
  categories: ReturnType<typeof useAppStore>['state']['categories'];
  currencyCode: ReturnType<typeof useAppStore>['state']['currencyCode'];
  walletName: string;
  hideAmounts: boolean;
  onPress: () => void;
}

function DrillTransactionRow({
  tx,
  categories,
  currencyCode,
  walletName,
  hideAmounts,
  onPress,
}: DrillTransactionRowProps) {
  const { colors } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const cat = getCategoryMeta(tx.categoryId, categories);
  const dateLabel = toLocalDateKey(new Date(tx.createdAt));
  const isIncome = tx.type === 'income';
  const isTransfer = tx.type === 'transfer';

  return (
    <TactilePressable haptic="light" onPress={onPress} style={styles.drillRow}>
      <View style={styles.drillIcon}>
        <CategoryIcon categoryId={tx.categoryId} category={cat} size={14} color={colors.text} />
      </View>
      <View style={styles.drillMeta}>
        <Text style={styles.drillTitle} numberOfLines={1}>
          {tx.note || (isTransfer ? 'Transfer' : cat.label)}
        </Text>
        <Text style={styles.drillSub} numberOfLines={1}>
          {dateLabel} • {walletName}
        </Text>
      </View>
      <Text
        style={[
          styles.drillAmount,
          !isTransfer && { color: isIncome ? colors.positive : colors.danger },
        ]}>
        {formatMinorUnits(
          isTransfer ? tx.amountMinor : isIncome ? tx.amountMinor : -tx.amountMinor,
          currencyCode,
          { showSign: !isTransfer, hidden: hideAmounts, omitDecimalsIfZero: true }
        )}
      </Text>
    </TactilePressable>
  );
}

const createStyles = (colors: AppColors, typography: AppTypography) =>
  StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.black,
  },
  content: {
    paddingHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    ...typography.h1,
  },
  subtitle: {
    ...typography.caption,
  },
  exportPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
  },
  exportPillText: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    color: colors.invertedText,
  },
  periodStrip: {
    gap: spacing.xs,
    paddingVertical: 2,
  },
  periodPill: {
    minHeight: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  periodPillActive: {
    backgroundColor: colors.invertedBg,
    borderColor: colors.invertedBg,
  },
  periodText: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    color: colors.textMuted,
  },
  periodTextActive: {
    color: colors.invertedText,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.sm,
    minHeight: 42,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepLabel: {
    fontFamily: fontFamily.semibold,
    fontSize: 13,
    color: colors.text,
  },
  customRangeCard: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  customField: {
    flex: 1,
    gap: 4,
  },
  customLabel: {
    fontFamily: fontFamily.semibold,
    fontSize: 10,
    letterSpacing: 0.6,
    color: colors.textMuted,
  },
  customInput: {
    minHeight: 42,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontFamily: fontFamily.medium,
    fontSize: 13,
    color: colors.text,
  },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardEyebrow: {
    ...typography.micro,
    letterSpacing: 0.9,
  },
  netText: {
    fontFamily: fontFamily.semibold,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  flowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  flowLabel: {
    width: 28,
    fontFamily: fontFamily.medium,
    fontSize: 13,
    color: colors.textMuted,
  },
  compareLabel: {
    width: 36,
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.textMuted,
  },
  flowTrack: {
    flex: 1,
    height: 10,
    borderRadius: radius.pill,
    backgroundColor: colors.black,
    overflow: 'hidden',
  },
  flowFillIncome: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.positive,
  },
  flowFillExpense: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.danger,
  },
  flowFillMuted: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.borderStrong,
  },
  flowAmount: {
    minWidth: 76,
    textAlign: 'right',
    fontFamily: fontFamily.semibold,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
    color: colors.text,
  },
  flowAmountMuted: {
    minWidth: 76,
    textAlign: 'right',
    fontFamily: fontFamily.medium,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
    color: colors.textMuted,
  },
  compareDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 2,
  },
  emptyNote: {
    ...typography.body,
    color: colors.textMuted,
  },
  donutSection: {
    gap: spacing.lg,
  },
  donutWrap: {
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    aspectRatio: 1,
  },
  donutCenter: {
    position: 'absolute',
    alignItems: 'center',
    maxWidth: 88,
  },
  donutTotalLabel: {
    fontFamily: fontFamily.semibold,
    fontSize: 9,
    letterSpacing: 0.7,
    color: colors.textMuted,
  },
  donutTotalVal: {
    fontFamily: fontFamily.bold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    color: colors.text,
  },
  catList: {
    gap: 6,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: radius.md,
  },
  catRowActive: {
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  catDot: {
    width: 8,
    height: 8,
    borderRadius: radius.pill,
  },
  catName: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: 14,
    color: colors.text,
  },
  catPct: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
    color: colors.textMuted,
  },
  catAmt: {
    minWidth: 76,
    textAlign: 'right',
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    color: colors.text,
  },
  drillDrawer: {
    backgroundColor: colors.black,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  drillList: {
    gap: 8,
  },
  drillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 4,
  },
  drillIcon: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drillMeta: {
    flex: 1,
  },
  drillTitle: {
    fontFamily: fontFamily.medium,
    fontSize: 13,
    color: colors.text,
  },
  drillSub: {
    fontFamily: fontFamily.regular,
    fontSize: 11,
    color: colors.textMuted,
  },
  drillAmount: {
    fontFamily: fontFamily.semibold,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
    color: colors.text,
  },
  trendHint: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.textMuted,
  },
  trendHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  trendCurrentVal: {
    ...typography.amountLg,
  },
  trendChartWrap: {
    gap: 6,
  },
  trendAxisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  trendAxisLabel: {
    fontFamily: fontFamily.medium,
    fontSize: 11,
    color: colors.textMuted,
  },
  weekdayRow: {
    flexDirection: 'row',
  },
  weekdayText: {
    flex: 1,
    textAlign: 'center',
    fontFamily: fontFamily.semibold,
    fontSize: 11,
    color: colors.textMuted,
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.2857%',
    minHeight: 48,
    padding: 4,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dayCellMuted: {
    opacity: 0.35,
  },
  dayCellToday: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  dayCellSelected: {
    backgroundColor: colors.invertedBg,
  },
  dayTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  dayNum: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    color: colors.text,
  },
  dayNumMuted: {
    color: colors.textMuted,
  },
  dayNumSelected: {
    color: colors.invertedText,
  },
  noSpendDot: {
    width: 5,
    height: 5,
    borderRadius: radius.pill,
    backgroundColor: colors.positive,
  },
  dayNet: {
    fontFamily: fontFamily.medium,
    fontSize: 9,
    fontVariant: ['tabular-nums'],
    color: colors.textMuted,
  },
  dayDetailBox: {
    backgroundColor: colors.black,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  dayDetailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dayDetailTitle: {
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    color: colors.text,
  },
  dayDetailSub: {
    fontFamily: fontFamily.regular,
    fontSize: 11,
    color: colors.textMuted,
  },
  addDayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 30,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
  },
  addDayBtnText: {
    fontFamily: fontFamily.semibold,
    fontSize: 11,
    color: colors.invertedText,
  },
});
