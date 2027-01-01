import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Table2,
  X,
} from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TactilePressable } from '@/components/tactile-pressable';
import { toLocalDateKey, useAppStore } from '@/store/app-store';
import { type AppColors, type AppTypography, fontFamily, radius, spacing } from '@/theme';
import { useAppTheme, useThemedStyles } from '@/theme/use-app-theme';
import {
  endOfDay,
  filterTransactionsInRange,
  parseLocalDateKey,
  startOfDay,
} from '@/utils/analytics';
import {
  exportAndShareReport,
  ExportPipelineError,
  type ExportFormat,
} from '@/utils/export';

export interface ExportInitialRange {
  startDate: Date;
  endDate: Date;
  label: string;
}

interface ExportSheetProps {
  visible: boolean;
  onClose: () => void;
  initialRange?: ExportInitialRange | null;
}

type RangePreset = 'current' | 'month' | 'last30' | 'year' | 'all' | 'custom';

interface InlineExportError {
  title: string;
  message: string;
  code: string;
  canFallbackToCsv: boolean;
}

const FORMAT_OPTIONS: {
  id: ExportFormat;
  title: string;
  subtitle: string;
  icon: typeof Table2;
}[] = [
  {
    id: 'csv',
    title: 'CSV Ledger',
    subtitle: 'RFC-4180 • formatted + minor-unit columns',
    icon: Table2,
  },
  {
    id: 'xlsx',
    title: 'Excel (.xlsx)',
    subtitle: 'Summary, Transactions & Accounts sheets',
    icon: FileSpreadsheet,
  },
  {
    id: 'pdf',
    title: 'PDF Report',
    subtitle: 'Printable summary & ledger statement',
    icon: FileText,
  },
];

export function ExportSheet({ visible, onClose, initialRange }: ExportSheetProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const { state, totalBalanceMinor } = useAppStore();

  const [format, setFormat] = useState<ExportFormat>('csv');
  const [preset, setPreset] = useState<RangePreset>(initialRange ? 'current' : 'all');
  const [customStart, setCustomStart] = useState(() => {
    const now = new Date();
    return toLocalDateKey(new Date(now.getFullYear(), now.getMonth(), 1));
  });
  const [customEnd, setCustomEnd] = useState(() => toLocalDateKey(new Date()));
  const [exporting, setExporting] = useState(false);
  const [errorState, setErrorState] = useState<InlineExportError | null>(null);
  const [showCode, setShowCode] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [successNote, setSuccessNote] = useState<string | null>(null);

  const effectivePreset: RangePreset =
    preset === 'current' && !initialRange ? 'all' : preset;

  const resolvedRange = useMemo<{
    startDate: Date | null;
    endDate: Date | null;
    label: string;
  }>(() => {
    const now = new Date();
    if (effectivePreset === 'current' && initialRange) {
      return initialRange;
    }
    if (effectivePreset === 'month') {
      const s = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      const e = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
      return {
        startDate: s,
        endDate: e,
        label: s.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
      };
    }
    if (effectivePreset === 'last30') {
      const s = startOfDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29));
      const e = endOfDay(now);
      return { startDate: s, endDate: e, label: 'Last 30 days' };
    }
    if (effectivePreset === 'year') {
      const s = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
      const e = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
      return { startDate: s, endDate: e, label: String(now.getFullYear()) };
    }
    if (effectivePreset === 'custom') {
      const ps = parseLocalDateKey(customStart) ?? new Date(now.getFullYear(), now.getMonth(), 1);
      const pe = parseLocalDateKey(customEnd) ?? now;
      const [a, b] = ps.getTime() <= pe.getTime() ? [ps, pe] : [pe, ps];
      return {
        startDate: startOfDay(a),
        endDate: endOfDay(b),
        label: `${toLocalDateKey(a)} to ${toLocalDateKey(b)}`,
      };
    }
    return { startDate: null, endDate: null, label: 'All time' };
  }, [customEnd, customStart, effectivePreset, initialRange]);

  const txCount = useMemo(() => {
    if (!resolvedRange.startDate || !resolvedRange.endDate) {
      return state.transactions.length;
    }
    return filterTransactionsInRange(
      state.transactions,
      resolvedRange.startDate,
      resolvedRange.endDate
    ).length;
  }, [resolvedRange.endDate, resolvedRange.startDate, state.transactions]);

  const rangePills: { id: RangePreset; label: string }[] = useMemo(() => {
    const base: { id: RangePreset; label: string }[] = [];
    if (initialRange) {
      base.push({ id: 'current', label: initialRange.label });
    }
    base.push(
      { id: 'month', label: 'This Month' },
      { id: 'last30', label: '30 Days' },
      { id: 'year', label: 'This Year' },
      { id: 'all', label: 'All Time' },
      { id: 'custom', label: 'Custom' }
    );
    return base;
  }, [initialRange]);

  const runExport = async (overrideFormat?: ExportFormat) => {
    const targetFormat = overrideFormat ?? format;
    if (overrideFormat) {
      setFormat(overrideFormat);
    }
    if (exporting) return;
    setErrorState(null);
    setSuccessNote(null);
    setShowCode(false);
    setCopiedCode(false);
    setExporting(true);
    try {
      const res = await exportAndShareReport({
        state,
        format: targetFormat,
        startDate: resolvedRange.startDate,
        endDate: resolvedRange.endDate,
        rangeLabel: resolvedRange.label,
        currentNetWorthMinor: totalBalanceMinor,
        hideAmounts: state.hideAmounts,
      });
      if (process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      }
      if (res.truncatedCount > 0) {
        setSuccessNote(
          `${res.fileName} ready (latest ${res.count - res.truncatedCount} of ${res.count} entries). Export CSV for all.`
        );
      } else if (res.printedViaWeb) {
        setSuccessNote('Opened browser print view for your PDF report.');
      } else if (res.count === 0) {
        setSuccessNote(`${res.fileName} ready (0 entries in range).`);
      } else {
        onClose();
      }
    } catch (err) {
      if (process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      }
      if (err instanceof ExportPipelineError) {
        setErrorState({
          title: err.userTitle,
          message: err.userMessage,
          code: err.code,
          canFallbackToCsv: err.canFallbackToCsv,
        });
      } else {
        setErrorState({
          title: 'Could not prepare export',
          message: 'Something interrupted the file export. Please try again or use CSV.',
          code: 'EXP_UNKNOWN',
          canFallbackToCsv: targetFormat !== 'csv',
        });
      }
    } finally {
      setExporting(false);
    }
  };

  const handleCopySupportCode = async () => {
    if (!errorState) return;
    try {
      await Clipboard.setStringAsync(`${errorState.code}-${format.toUpperCase()}`);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // Ignore clipboard unavailability quietly
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}>
      <View style={[styles.root, { paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Export Ledger</Text>
            <Text style={styles.subtitle}>Centsational: Money Tracker App</Text>
          </View>
          <TactilePressable
            onPress={onClose}
            style={styles.closeBtn}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Close export sheet">
            <X size={18} color={colors.text} strokeWidth={2.2} />
          </TactilePressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          {state.hideAmounts && (
            <View style={styles.maskedNotice}>
              <EyeOff size={15} color={colors.text} strokeWidth={2} />
              <Text style={styles.maskedNoticeText}>
                Hide Amounts is ON: exported numbers will be masked for privacy.
              </Text>
            </View>
          )}

          {errorState && (
            <View style={styles.errorCard}>
              <View style={styles.errorHeader}>
                <AlertCircle size={18} color={colors.danger} strokeWidth={2.2} />
                <Text style={styles.errorTitle}>{errorState.title}</Text>
              </View>
              <Text style={styles.errorBody}>{errorState.message}</Text>

              <View style={styles.errorActions}>
                <TactilePressable
                  onPress={() => runExport()}
                  style={styles.errorPrimaryBtn}
                  haptic="light">
                  <Text style={styles.errorPrimaryText}>Retry</Text>
                </TactilePressable>

                {errorState.canFallbackToCsv && (
                  <TactilePressable
                    onPress={() => runExport('csv')}
                    style={styles.errorSecondaryBtn}
                    haptic="selection">
                    <Text style={styles.errorSecondaryText}>Export CSV instead</Text>
                  </TactilePressable>
                )}

                <TactilePressable
                  onPress={() => setErrorState(null)}
                  style={styles.errorDismissBtn}
                  haptic="selection">
                  <Text style={styles.errorDismissText}>Dismiss</Text>
                </TactilePressable>
              </View>

              <TactilePressable
                haptic="none"
                onPress={() => setShowCode((v) => !v)}
                style={styles.detailToggle}>
                <Text style={styles.detailToggleText}>
                  {showCode ? 'Hide support code' : 'Details'}
                </Text>
                {showCode ? (
                  <ChevronUp size={14} color={colors.textMuted} />
                ) : (
                  <ChevronDown size={14} color={colors.textMuted} />
                )}
              </TactilePressable>

              {showCode && (
                <View style={styles.codeRow}>
                  <Text style={styles.codeText} selectable>
                    {errorState.code}-{format.toUpperCase()}
                  </Text>
                  <TactilePressable
                    haptic="selection"
                    onPress={handleCopySupportCode}
                    style={styles.copyBtn}>
                    {copiedCode ? (
                      <Check size={13} color={colors.positive} strokeWidth={2.4} />
                    ) : (
                      <Copy size={13} color={colors.text} strokeWidth={2} />
                    )}
                    <Text style={styles.copyBtnText}>
                      {copiedCode ? 'Copied' : 'Copy support code'}
                    </Text>
                  </TactilePressable>
                </View>
              )}
            </View>
          )}

          {successNote && (
            <View style={styles.successCard}>
              <Check size={16} color={colors.positive} strokeWidth={2.4} />
              <Text style={styles.successText}>{successNote}</Text>
            </View>
          )}

          <View style={styles.section}>
            <Text style={styles.eyebrow}>DATE RANGE</Text>
            <View style={styles.pillWrap}>
              {rangePills.map((p) => {
                const active = effectivePreset === p.id;
                return (
                  <TactilePressable
                    key={p.id}
                    haptic="selection"
                    onPress={() => setPreset(p.id)}
                    style={[styles.rangePill, active && styles.rangePillActive]}>
                    <Text
                      style={[styles.rangePillText, active && styles.rangePillTextActive]}
                      numberOfLines={1}>
                      {p.label}
                    </Text>
                  </TactilePressable>
                );
              })}
            </View>

            {effectivePreset === 'custom' && (
              <View style={styles.customRow}>
                <View style={styles.customCol}>
                  <Text style={styles.inputLabel}>START (YYYY-MM-DD)</Text>
                  <TextInput
                    value={customStart}
                    onChangeText={setCustomStart}
                    placeholder="2026-01-01"
                    placeholderTextColor={colors.textSubtle}
                    style={styles.input}
                  />
                </View>
                <View style={styles.customCol}>
                  <Text style={styles.inputLabel}>END (YYYY-MM-DD)</Text>
                  <TextInput
                    value={customEnd}
                    onChangeText={setCustomEnd}
                    placeholder="2026-12-31"
                    placeholderTextColor={colors.textSubtle}
                    style={styles.input}
                  />
                </View>
              </View>
            )}
          </View>

          <View style={styles.section}>
            <Text style={styles.eyebrow}>FORMAT</Text>
            <View style={styles.formatList}>
              {FORMAT_OPTIONS.map((opt) => {
                const active = format === opt.id;
                const Icon = opt.icon;
                return (
                  <TactilePressable
                    key={opt.id}
                    haptic="selection"
                    onPress={() => {
                      setFormat(opt.id);
                      setErrorState(null);
                    }}
                    style={[styles.formatCard, active && styles.formatCardActive]}>
                    <View style={[styles.iconBox, active && styles.iconBoxActive]}>
                      <Icon
                        size={18}
                        color={active ? colors.invertedText : colors.text}
                        strokeWidth={2}
                      />
                    </View>
                    <View style={styles.formatMeta}>
                      <Text style={styles.formatTitle}>{opt.title}</Text>
                      <Text style={styles.formatSub}>{opt.subtitle}</Text>
                    </View>
                    <View style={[styles.radio, active && styles.radioActive]} />
                  </TactilePressable>
                );
              })}
            </View>
          </View>

          <View style={styles.previewBox}>
            <Text style={styles.previewLabel}>READY TO EXPORT</Text>
            <Text style={styles.previewValue}>
              {txCount} {txCount === 1 ? 'transaction' : 'transactions'} • {resolvedRange.label}
              {state.hideAmounts ? ' • Masked' : ''}
            </Text>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <TactilePressable
            onPress={() => runExport()}
            disabled={exporting}
            style={[styles.exportBtn, exporting && { opacity: 0.6 }]}>
            {exporting ? (
              <ActivityIndicator size="small" color={colors.invertedText} />
            ) : (
              <>
                <Download size={18} color={colors.invertedText} strokeWidth={2.4} />
                <Text style={styles.exportBtnText}>
                  Export {format.toUpperCase()}
                </Text>
              </>
            )}
          </TactilePressable>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (colors: AppColors, typography: AppTypography) =>
  StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  title: {
    ...typography.h2,
  },
  subtitle: {
    ...typography.caption,
    marginTop: 2,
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
  body: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  maskedNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    padding: spacing.md,
  },
  maskedNoticeText: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.textSecondary,
  },
  errorCard: {
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    padding: spacing.md,
    gap: spacing.sm,
  },
  errorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  errorTitle: {
    fontFamily: fontFamily.bold,
    fontSize: 14,
    color: colors.text,
  },
  errorBody: {
    fontFamily: fontFamily.regular,
    fontSize: 13,
    lineHeight: 19,
    color: colors.textSecondary,
  },
  errorActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: 2,
  },
  errorPrimaryBtn: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorPrimaryText: {
    fontFamily: fontFamily.bold,
    fontSize: 12,
    color: colors.invertedText,
  },
  errorSecondaryBtn: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorSecondaryText: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    color: colors.text,
  },
  errorDismissBtn: {
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorDismissText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.textMuted,
  },
  detailToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 32,
    alignSelf: 'flex-start',
  },
  detailToggleText: {
    fontFamily: fontFamily.medium,
    fontSize: 11,
    color: colors.textMuted,
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    backgroundColor: colors.black,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  codeText: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    color: colors.textMuted,
  },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 36,
    paddingHorizontal: spacing.sm,
  },
  copyBtnText: {
    fontFamily: fontFamily.semibold,
    fontSize: 11,
    color: colors.text,
  },
  successCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.positiveBg,
    borderWidth: 1,
    borderColor: colors.positive,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  successText: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.text,
  },
  section: {
    gap: spacing.sm,
  },
  eyebrow: {
    ...typography.micro,
    letterSpacing: 0.9,
  },
  pillWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  rangePill: {
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rangePillActive: {
    backgroundColor: colors.invertedBg,
    borderColor: colors.invertedBg,
  },
  rangePillText: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    color: colors.textMuted,
  },
  rangePillTextActive: {
    color: colors.invertedText,
  },
  customRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  customCol: {
    flex: 1,
    gap: 4,
  },
  inputLabel: {
    fontFamily: fontFamily.semibold,
    fontSize: 10,
    letterSpacing: 0.6,
    color: colors.textMuted,
  },
  input: {
    minHeight: 44,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontFamily: fontFamily.medium,
    fontSize: 13,
    color: colors.text,
  },
  formatList: {
    gap: spacing.sm,
  },
  formatCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    padding: spacing.md,
    minHeight: 64,
  },
  formatCardActive: {
    borderColor: colors.borderActive,
    backgroundColor: colors.cardElevated,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.black,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxActive: {
    backgroundColor: colors.invertedBg,
    borderColor: colors.invertedBg,
  },
  formatMeta: {
    flex: 1,
    gap: 2,
  },
  formatTitle: {
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    color: colors.text,
  },
  formatSub: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: colors.textMuted,
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.borderStrong,
  },
  radioActive: {
    borderColor: colors.invertedBg,
    backgroundColor: colors.invertedBg,
  },
  previewBox: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: 4,
  },
  previewLabel: {
    ...typography.micro,
    letterSpacing: 0.8,
  },
  previewValue: {
    fontFamily: fontFamily.medium,
    fontSize: 13,
    color: colors.text,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  exportBtn: {
    minHeight: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  exportBtnText: {
    fontFamily: fontFamily.bold,
    fontSize: 15,
    color: colors.invertedText,
  },
});
