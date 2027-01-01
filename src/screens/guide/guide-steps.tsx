import {
  ArrowLeftRight,
  CalendarDays,
  Copy,
  Download,
  EyeOff,
  Hash,
  Plus,
  Repeat,
  Split,
  Trash2,
  Users,
  Zap,
} from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fontFamily, radius, spacing } from '@/theme';

export interface GuideStepConfig {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  bullets: string[];
  renderVisual: () => React.ReactNode;
}

export const GUIDE_STEPS: GuideStepConfig[] = [
  {
    id: 'quick-log',
    eyebrow: '01 • SPEED',
    title: '3-Tap Logging &\nCalculator',
    subtitle: 'Tap the center + button anywhere to log a spend in seconds.',
    bullets: [
      'Inline math right on the numpad (250+90+40)',
      'One-tap Favorites for daily coffee, lunch, or transit',
    ],
    renderVisual: () => (
      <View style={styles.previewCard}>
        <View style={styles.calcDisplay}>
          <Text style={styles.calcExpr}>250 + 90 + 40</Text>
          <Text style={styles.calcTotal}>= 380</Text>
        </View>

        <View style={styles.chipRow}>
          <View style={styles.chip}>
            <Zap size={12} color={colors.text} strokeWidth={2.3} />
            <Text style={styles.chipText}>Coffee • 150</Text>
          </View>
          <View style={styles.chip}>
            <Zap size={12} color={colors.text} strokeWidth={2.3} />
            <Text style={styles.chipText}>Lunch • 350</Text>
          </View>
        </View>

        <View style={styles.centerFabHint}>
          <View style={styles.fabCircle}>
            <Plus size={18} color={colors.invertedText} strokeWidth={2.6} />
          </View>
          <Text style={styles.hintCaption}>Center + opens Quick Add from any tab</Text>
        </View>
      </View>
    ),
  },
  {
    id: 'transfers',
    eyebrow: '02 • DOUBLE-ENTRY',
    title: 'Expense, Income\n& Transfers',
    subtitle: 'Move money between Cash, Bank, or Cards without inflating spend.',
    bullets: [
      'Transfers update both wallets automatically',
      'Card settlements stay out of monthly expense charts',
    ],
    renderVisual: () => (
      <View style={styles.previewCard}>
        <View style={styles.segmentRow}>
          <View style={styles.segmentItem}>
            <Text style={styles.segmentText}>Expense</Text>
          </View>
          <View style={styles.segmentItem}>
            <Text style={styles.segmentText}>Income</Text>
          </View>
          <View style={[styles.segmentItem, styles.segmentItemActive]}>
            <Text style={styles.segmentTextActive}>Transfer</Text>
          </View>
        </View>

        <View style={styles.transferBox}>
          <View style={styles.walletPill}>
            <Text style={styles.walletPillText}>Bank</Text>
          </View>
          <ArrowLeftRight size={16} color={colors.textMuted} strokeWidth={2.2} />
          <View style={styles.walletPill}>
            <Text style={styles.walletPillText}>Cash</Text>
          </View>
          <Text style={styles.monoAmount}>5,000</Text>
        </View>

        <View style={styles.metaBadge}>
          <Text style={styles.metaBadgeText}>Excluded from spend &amp; income totals</Text>
        </View>
      </View>
    ),
  },
  {
    id: 'gestures',
    eyebrow: '03 • ORGANIZATION',
    title: 'Categories, Splits\n& Swipe Gestures',
    subtitle: 'Split one receipt across categories, tag it, and swipe rows fast.',
    bullets: [
      'Swipe right to duplicate • Swipe left to edit or delete',
      '5-sec Undo toast + 30-day Trash Bin safety net',
    ],
    renderVisual: () => (
      <View style={styles.previewCard}>
        <View style={styles.txMockRow}>
          <View style={styles.txMockLeft}>
            <Text style={styles.txMockTitle}>Supermarket</Text>
            <View style={styles.txMockTags}>
              <View style={styles.miniTag}>
                <Split size={11} color={colors.textMuted} />
                <Text style={styles.miniTagText}>Split ×2</Text>
              </View>
              <View style={styles.miniTag}>
                <Hash size={11} color={colors.textMuted} />
                <Text style={styles.miniTagText}>home</Text>
              </View>
            </View>
          </View>
          <Text style={styles.txMockAmt}>-1,420</Text>
        </View>

        <View style={styles.gestureRow}>
          <View style={styles.gesturePill}>
            <Copy size={13} color={colors.text} strokeWidth={2.2} />
            <Text style={styles.gestureText}>Swipe right: Duplicate</Text>
          </View>
          <View style={styles.gesturePill}>
            <Trash2 size={13} color={colors.danger} strokeWidth={2.2} />
            <Text style={styles.gestureText}>Left: 30d Trash</Text>
          </View>
        </View>
      </View>
    ),
  },
  {
    id: 'budgets-ious',
    eyebrow: '04 • CONTROL',
    title: 'Budgets, Bills\n& Lend / Borrow',
    subtitle: 'Stay ahead with gentle alerts, rollovers, and separate IOU tracking.',
    bullets: [
      '80% & 100% soft warnings plus optional budget rollover',
      'Recurring bills & Lend/Borrow stay off spending charts',
    ],
    renderVisual: () => (
      <View style={styles.previewCard}>
        <View style={styles.budgetHeader}>
          <Text style={styles.budgetLabel}>Monthly Cap</Text>
          <View style={styles.warnBadge}>
            <Text style={styles.warnBadgeText}>82% • Soft Alert</Text>
          </View>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: '82%' }]} />
        </View>

        <View style={styles.chipRow}>
          <View style={styles.chip}>
            <Repeat size={12} color={colors.text} strokeWidth={2.2} />
            <Text style={styles.chipText}>Rollover On</Text>
          </View>
          <View style={styles.chip}>
            <Users size={12} color={colors.positive} strokeWidth={2.2} />
            <Text style={styles.chipText}>IOUs Separate</Text>
          </View>
        </View>
      </View>
    ),
  },
  {
    id: 'privacy-exports',
    eyebrow: '05 • INSIGHTS & PRIVACY',
    title: 'Calendar, Exports\n& Hide Amounts',
    subtitle: 'Inspect daily net cashflow, export anytime, and mask balances in public.',
    bullets: [
      'Daily net calendar grid + CSV, Excel (XLSX), and PDF exports',
      'One-tap Hide Amounts masks every figure across the app',
    ],
    renderVisual: () => (
      <View style={styles.previewCard}>
        <View style={styles.calendarStrip}>
          {[
            { day: '12', val: '-420', neg: true },
            { day: '13', val: '+2.5k', neg: false },
            { day: '14', val: '-180', neg: true },
            { day: '15', val: '0', neg: false },
          ].map((cell) => (
            <View key={cell.day} style={styles.calCell}>
              <Text style={styles.calDay}>{cell.day}</Text>
              <Text
                style={[
                  styles.calVal,
                  cell.neg ? { color: colors.textMuted } : { color: colors.positive },
                ]}>
                {cell.val}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.chipRow}>
          <View style={styles.chip}>
            <CalendarDays size={12} color={colors.text} strokeWidth={2.2} />
            <Text style={styles.chipText}>Daily Net</Text>
          </View>
          <View style={styles.chip}>
            <Download size={12} color={colors.text} strokeWidth={2.2} />
            <Text style={styles.chipText}>CSV • XLSX • PDF</Text>
          </View>
          <View style={styles.chip}>
            <EyeOff size={12} color={colors.text} strokeWidth={2.2} />
            <Text style={styles.chipText}>••••</Text>
          </View>
        </View>
      </View>
    ),
  },
];

const styles = StyleSheet.create({
  previewCard: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  calcDisplay: {
    backgroundColor: colors.cardElevated,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  calcExpr: {
    fontFamily: fontFamily.medium,
    fontSize: 15,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  calcTotal: {
    fontFamily: fontFamily.bold,
    fontSize: 20,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.cardElevated,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  chipText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  centerFabHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  fabCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.invertedBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hintCaption: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.textMuted,
  },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: colors.cardElevated,
    borderRadius: radius.md,
    padding: 3,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentItem: {
    flex: 1,
    paddingVertical: 6,
    alignItems: 'center',
    borderRadius: radius.sm,
  },
  segmentItemActive: {
    backgroundColor: colors.invertedBg,
  },
  segmentText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.textMuted,
  },
  segmentTextActive: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    color: colors.invertedText,
  },
  transferBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.cardElevated,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  walletPill: {
    backgroundColor: colors.card,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  walletPillText: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    color: colors.text,
  },
  monoAmount: {
    marginLeft: 'auto',
    fontFamily: fontFamily.bold,
    fontSize: 16,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  metaBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.cardElevated,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
  },
  metaBadgeText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.textMuted,
  },
  txMockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.cardElevated,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  txMockLeft: {
    gap: 6,
  },
  txMockTitle: {
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    color: colors.text,
  },
  txMockTags: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  miniTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.card,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  miniTagText: {
    fontFamily: fontFamily.medium,
    fontSize: 11,
    color: colors.textMuted,
  },
  txMockAmt: {
    fontFamily: fontFamily.bold,
    fontSize: 15,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  gestureRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  gesturePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.cardElevated,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 8,
  },
  gestureText: {
    fontFamily: fontFamily.medium,
    fontSize: 11,
    color: colors.textSecondary,
  },
  budgetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  budgetLabel: {
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    color: colors.text,
  },
  warnBadge: {
    backgroundColor: colors.warningBg,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  warnBadgeText: {
    fontFamily: fontFamily.semibold,
    fontSize: 11,
    color: colors.warning,
    fontVariant: ['tabular-nums'],
  },
  progressTrack: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.cardElevated,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.pill,
    backgroundColor: colors.warning,
  },
  calendarStrip: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  calCell: {
    flex: 1,
    backgroundColor: colors.cardElevated,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    gap: 2,
  },
  calDay: {
    fontFamily: fontFamily.medium,
    fontSize: 11,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  calVal: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
});
