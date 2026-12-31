import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { CategoryIcon } from '@/components/category-icon';
import { TactilePressable } from '@/components/tactile-pressable';
import { getCategoryMeta } from '@/constants/categories';
import { useAppStore } from '@/store/app-store';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';
import type { CategoryId } from '@/types/finance';
import { formatMinorUnits } from '@/utils/money';

const MONO_SHADES = ['#FFFFFF', '#D4D4D8', '#A1A1AA', '#71717A', '#52525B', '#3F3F46'];

export function StatsScreen() {
  const insets = useSafeAreaInsets();
  const { state, monthSpentMinor } = useAppStore();
  const [range, setRange] = useState<'month' | 'all'>('month');

  const filteredTx = useMemo(() => {
    if (range === 'all') return state.transactions;
    const now = new Date();
    return state.transactions.filter((tx) => {
      const d = new Date(tx.createdAt);
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    });
  }, [range, state.transactions]);

  const { totalExpense, totalIncome, byCategory } = useMemo(() => {
    let exp = 0;
    let inc = 0;
    const catTotals = new Map<CategoryId, number>();

    for (const tx of filteredTx) {
      if (tx.type === 'transfer') continue;
      if (tx.type === 'expense') {
        exp += tx.amountMinor;
        if (tx.splits && tx.splits.length > 0) {
          let splitSum = 0;
          for (const sp of tx.splits) {
            catTotals.set(sp.categoryId, (catTotals.get(sp.categoryId) ?? 0) + sp.amountMinor);
            splitSum += sp.amountMinor;
          }
          const remainder = Math.max(0, tx.amountMinor - splitSum);
          if (remainder > 0) {
            catTotals.set(tx.categoryId, (catTotals.get(tx.categoryId) ?? 0) + remainder);
          }
        } else {
          catTotals.set(tx.categoryId, (catTotals.get(tx.categoryId) ?? 0) + tx.amountMinor);
        }
      } else {
        inc += tx.amountMinor;
      }
    }

    const sorted = Array.from(catTotals.entries())
      .map(([categoryId, amountMinor]) => ({ categoryId, amountMinor }))
      .sort((a, b) => b.amountMinor - a.amountMinor);

    return { totalExpense: exp, totalIncome: inc, byCategory: sorted };
  }, [filteredTx]);

  // Last 7 days daily spend bars
  const weeklyBars = useMemo(() => {
    const days: { label: string; amountMinor: number }[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const dayLabel = d.toLocaleDateString(undefined, { weekday: 'narrow' });
      let sum = 0;
      for (const tx of state.transactions) {
        if (tx.type !== 'expense') continue;
        const td = new Date(tx.createdAt);
        if (
          td.getFullYear() === d.getFullYear() &&
          td.getMonth() === d.getMonth() &&
          td.getDate() === d.getDate()
        ) {
          sum += tx.amountMinor;
        }
      }
      days.push({ label: dayLabel, amountMinor: sum });
    }
    return days;
  }, [state.transactions]);

  const maxDailyMinor = Math.max(1, ...weeklyBars.map((b) => b.amountMinor));
  const netMinor = totalIncome - totalExpense;
  const maxFlow = Math.max(1, totalIncome, totalExpense);

  // Donut geometry
  const donutSize = 132;
  const strokeWidth = 16;
  const r = (donutSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;

  const donutSegments = useMemo(() => {
    const top = byCategory.slice(0, 6);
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
      const pct = totalExpense > 0 ? item.amountMinor / totalExpense : 0;
      const segLength = pct * circumference;
      return [
        ...acc,
        {
          categoryId: item.categoryId,
          color: MONO_SHADES[idx % MONO_SHADES.length],
          segLength,
          dashOffset: -prevOffset,
        },
      ];
    }, []);
  }, [byCategory, circumference, totalExpense]);

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + spacing.md, paddingBottom: spacing.xxxl },
      ]}
      showsVerticalScrollIndicator={false}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.title}>Stats</Text>
          <Text style={styles.subtitle}>Where your cash actually went</Text>
        </View>

        <View style={styles.rangeToggle}>
          {(['month', 'all'] as const).map((key) => {
            const active = range === key;
            return (
              <TactilePressable
                key={key}
                haptic="selection"
                onPress={() => setRange(key)}
                style={[styles.rangeBtn, active && styles.rangeBtnActive]}>
                <Text style={[styles.rangeText, active && styles.rangeTextActive]}>
                  {key === 'month' ? 'Month' : 'All'}
                </Text>
              </TactilePressable>
            );
          })}
        </View>
      </View>

      {/* Income vs Expense */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardEyebrow}>INCOME VS SPEND</Text>
          <Text
            style={[
              styles.netText,
              netMinor < 0 ? { color: colors.danger } : { color: colors.positive },
            ]}
            selectable>
            Net{' '}
            {formatMinorUnits(netMinor, state.currencyCode, {
              showSign: true,
              hidden: state.hideAmounts,
              omitDecimalsIfZero: true,
            })}
          </Text>
        </View>

        <View style={styles.flowRow}>
          <Text style={styles.flowLabel}>In</Text>
          <View style={styles.flowTrack}>
            <View
              style={[
                styles.flowFillIncome,
                { width: `${Math.round((totalIncome / maxFlow) * 100)}%` },
              ]}
            />
          </View>
          <Text style={styles.flowAmount} selectable>
            {formatMinorUnits(totalIncome, state.currencyCode, {
              hidden: state.hideAmounts,
              omitDecimalsIfZero: true,
            })}
          </Text>
        </View>

        <View style={styles.flowRow}>
          <Text style={styles.flowLabel}>Out</Text>
          <View style={styles.flowTrack}>
            <View
              style={[
                styles.flowFillExpense,
                { width: `${Math.round((totalExpense / maxFlow) * 100)}%` },
              ]}
            />
          </View>
          <Text style={styles.flowAmount} selectable>
            {formatMinorUnits(totalExpense, state.currencyCode, {
              hidden: state.hideAmounts,
              omitDecimalsIfZero: true,
            })}
          </Text>
        </View>
      </View>

      {/* Category Breakdown Donut + List */}
      <View style={styles.card}>
        <Text style={styles.cardEyebrow}>CATEGORY BREAKDOWN</Text>

        {byCategory.length === 0 ? (
          <Text style={styles.emptyNote}>
            Log a few spends to see your category breakdown.
          </Text>
        ) : (
          <View style={styles.donutSection}>
            <View style={styles.donutWrap}>
              <Svg width={donutSize} height={donutSize}>
                <Circle
                  cx={donutSize / 2}
                  cy={donutSize / 2}
                  r={r}
                  stroke={colors.border}
                  strokeWidth={strokeWidth}
                  fill="none"
                />
                {donutSegments.map((seg) => (
                  <Circle
                    key={seg.categoryId}
                    cx={donutSize / 2}
                    cy={donutSize / 2}
                    r={r}
                    stroke={seg.color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${seg.segLength} ${circumference}`}
                    strokeDashoffset={seg.dashOffset}
                    rotation={-90}
                    origin={`${donutSize / 2}, ${donutSize / 2}`}
                    fill="none"
                  />
                ))}
              </Svg>
              <View style={styles.donutCenter}>
                <Text style={styles.donutTotalLabel}>SPENT</Text>
                <Text style={styles.donutTotalVal} numberOfLines={1} adjustsFontSizeToFit>
                  {formatMinorUnits(totalExpense, state.currencyCode, {
                    hidden: state.hideAmounts,
                    omitDecimalsIfZero: true,
                  })}
                </Text>
              </View>
            </View>

            <View style={styles.catList}>
              {byCategory.map((item, idx) => {
                const cat = getCategoryMeta(item.categoryId, state.categories);
                const pct =
                  totalExpense > 0 ? Math.round((item.amountMinor / totalExpense) * 100) : 0;
                return (
                  <View key={item.categoryId} style={styles.catRow}>
                    <View
                      style={[
                        styles.catDot,
                        { backgroundColor: MONO_SHADES[idx % MONO_SHADES.length] },
                      ]}
                    />
                    <CategoryIcon
                      categoryId={item.categoryId}
                      category={cat}
                      size={14}
                      color={colors.textMuted}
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
                  </View>
                );
              })}
            </View>
          </View>
        )}
      </View>

      {/* 7-Day Spend Trend */}
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardEyebrow}>LAST 7 DAYS</Text>
          <Text style={styles.trendHint}>
            This month:{' '}
            {formatMinorUnits(monthSpentMinor, state.currencyCode, {
              hidden: state.hideAmounts,
              omitDecimalsIfZero: true,
            })}
          </Text>
        </View>

        <View style={styles.barChart}>
          {weeklyBars.map((bar, idx) => {
            const heightPct = Math.max(8, Math.round((bar.amountMinor / maxDailyMinor) * 100));
            const isToday = idx === weeklyBars.length - 1;
            return (
              <View key={idx} style={styles.barCol}>
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      { height: `${heightPct}%` },
                      !isToday && styles.barFillMuted,
                    ]}
                  />
                </View>
                <Text style={[styles.barLabel, isToday && styles.barLabelToday]}>
                  {bar.label}
                </Text>
              </View>
            );
          })}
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
  rangeToggle: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    padding: 3,
  },
  rangeBtn: {
    minHeight: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rangeBtnActive: {
    backgroundColor: colors.invertedBg,
  },
  rangeText: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    color: colors.textMuted,
  },
  rangeTextActive: {
    color: colors.invertedText,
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
    backgroundColor: colors.text,
  },
  flowAmount: {
    minWidth: 76,
    textAlign: 'right',
    fontFamily: fontFamily.semibold,
    fontSize: 13,
    fontVariant: ['tabular-nums'],
    color: colors.text,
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
  },
  donutCenter: {
    position: 'absolute',
    alignItems: 'center',
    maxWidth: 88,
  },
  donutTotalLabel: {
    fontFamily: fontFamily.semibold,
    fontSize: 10,
    letterSpacing: 0.8,
    color: colors.textMuted,
  },
  donutTotalVal: {
    fontFamily: fontFamily.bold,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    color: colors.text,
  },
  catList: {
    gap: spacing.sm,
  },
  catRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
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
  trendHint: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.textMuted,
  },
  barChart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 120,
    gap: spacing.sm,
    paddingTop: spacing.sm,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    height: '100%',
  },
  barTrack: {
    flex: 1,
    width: '100%',
    backgroundColor: colors.black,
    borderRadius: radius.sm,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    backgroundColor: colors.text,
    borderRadius: radius.sm,
  },
  barFillMuted: {
    backgroundColor: colors.borderStrong,
  },
  barLabel: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.textMuted,
  },
  barLabelToday: {
    fontFamily: fontFamily.bold,
    color: colors.text,
  },
});
