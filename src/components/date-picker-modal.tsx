import { ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { TactilePressable } from '@/components/tactile-pressable';
import { toLocalDateKey } from '@/store/app-store';
import { type AppColors, type AppTypography, fontFamily, radius, spacing } from '@/theme';
import { useAppTheme, useThemedStyles } from '@/theme/use-app-theme';

interface DatePickerModalProps {
  visible: boolean;
  value?: string;
  title?: string;
  onSelect: (isoDate: string) => void;
  onClear?: () => void;
  onClose: () => void;
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function parseIsoOrToday(iso?: string): Date {
  if (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m, d] = iso.split('-').map(Number);
    const parsed = new Date(y, m - 1, d);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

export function DatePickerModal({
  visible,
  value,
  title = 'Select Due Date',
  onSelect,
  onClear,
  onClose,
}: DatePickerModalProps) {
  const { colors } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const [viewDate, setViewDate] = useState<Date>(() => parseIsoOrToday(value));

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const monthLabel = viewDate.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const cells = useMemo(() => {
    const firstDayOfMonth = new Date(year, month, 1);
    const startWeekday = firstDayOfMonth.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const items: { key: string; dayNum: number | null; dateKey?: string }[] = [];
    for (let i = 0; i < startWeekday; i++) {
      items.push({ key: `pad-${i}`, dayNum: null });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      items.push({ key: `day-${day}`, dayNum: day, dateKey: toLocalDateKey(d) });
    }
    while (items.length % 7 !== 0) {
      items.push({ key: `tail-${items.length}`, dayNum: null });
    }
    return items;
  }, [month, year]);

  const todayKey = toLocalDateKey();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.sheet} onPress={(e) => e.stopPropagation()}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <TactilePressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
              <X size={16} color={colors.text} />
            </TactilePressable>
          </View>

          <View style={styles.monthBar}>
            <TactilePressable
              onPress={() => setViewDate(new Date(year, month - 1, 1))}
              style={styles.navBtn}
              hitSlop={8}>
              <ChevronLeft size={18} color={colors.text} />
            </TactilePressable>
            <Text style={styles.monthTitle}>{monthLabel}</Text>
            <TactilePressable
              onPress={() => setViewDate(new Date(year, month + 1, 1))}
              style={styles.navBtn}
              hitSlop={8}>
              <ChevronRight size={18} color={colors.text} />
            </TactilePressable>
          </View>

          <View style={styles.weekRow}>
            {WEEKDAYS.map((w, idx) => (
              <Text key={`${w}-${idx}`} style={styles.weekLabel}>
                {w}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {cells.map((cell) => {
              if (!cell.dayNum || !cell.dateKey) {
                return <View key={cell.key} style={styles.dayCell} />;
              }
              const isSelected = value === cell.dateKey;
              const isToday = todayKey === cell.dateKey;
              return (
                <TactilePressable
                  key={cell.key}
                  haptic="selection"
                  onPress={() => {
                    onSelect(cell.dateKey!);
                    onClose();
                  }}
                  style={[
                    styles.dayCell,
                    isToday && styles.dayToday,
                    isSelected && styles.daySelected,
                  ]}>
                  <Text
                    style={[
                      styles.dayText,
                      isSelected && styles.dayTextSelected,
                    ]}>
                    {cell.dayNum}
                  </Text>
                </TactilePressable>
              );
            })}
          </View>

          <View style={styles.footer}>
            {onClear && (
              <TactilePressable
                onPress={() => {
                  onClear();
                  onClose();
                }}
                style={styles.secondaryBtn}>
                <Text style={styles.secondaryText}>Clear</Text>
              </TactilePressable>
            )}
            <TactilePressable
              onPress={() => {
                onSelect(todayKey);
                onClose();
              }}
              style={styles.primaryBtn}>
              <Text style={styles.primaryText}>Today</Text>
            </TactilePressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const createStyles = (colors: AppColors, typography: AppTypography) =>
  StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.6)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.lg,
    },
    sheet: {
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
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    title: {
      ...typography.h3,
    },
    closeBtn: {
      width: 32,
      height: 32,
      borderRadius: radius.pill,
      backgroundColor: colors.cardElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    monthBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    navBtn: {
      width: 36,
      height: 36,
      borderRadius: radius.pill,
      backgroundColor: colors.cardElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    monthTitle: {
      fontFamily: fontFamily.semibold,
      fontSize: 15,
      color: colors.text,
    },
    weekRow: {
      flexDirection: 'row',
    },
    weekLabel: {
      width: '14.28%',
      textAlign: 'center',
      fontFamily: fontFamily.semibold,
      fontSize: 11,
      color: colors.textMuted,
    },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
    },
    dayCell: {
      width: '14.28%',
      aspectRatio: 1,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radius.pill,
    },
    dayToday: {
      borderWidth: 1,
      borderColor: colors.borderStrong,
    },
    daySelected: {
      backgroundColor: colors.invertedBg,
    },
    dayText: {
      fontFamily: fontFamily.medium,
      fontSize: 13,
      fontVariant: ['tabular-nums'],
      color: colors.text,
    },
    dayTextSelected: {
      fontFamily: fontFamily.bold,
      color: colors.invertedText,
    },
    footer: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    secondaryBtn: {
      flex: 1,
      minHeight: 42,
      borderRadius: radius.pill,
      borderWidth: 1,
      borderColor: colors.borderStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    secondaryText: {
      fontFamily: fontFamily.semibold,
      fontSize: 13,
      color: colors.text,
    },
    primaryBtn: {
      flex: 1,
      minHeight: 42,
      borderRadius: radius.pill,
      backgroundColor: colors.invertedBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    primaryText: {
      fontFamily: fontFamily.bold,
      fontSize: 13,
      color: colors.invertedText,
    },
  });
