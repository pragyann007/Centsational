import { HelpCircle, X } from 'lucide-react-native';
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { TactilePressable } from '@/components/tactile-pressable';
import { type AppColors, type AppTypography, fontFamily, radius, spacing } from '@/theme';
import { useAppTheme, useThemedStyles } from '@/theme/use-app-theme';

interface HelpTooltipButtonProps {
  title: string;
  body: string;
  accessibilityLabel?: string;
  size?: number;
}

export function HelpTooltipButton({
  title,
  body,
  accessibilityLabel,
  size = 15,
}: HelpTooltipButtonProps) {
  const { colors } = useAppTheme();
  const styles = useThemedStyles(createStyles);
  const [open, setOpen] = useState(false);

  return (
    <>
      <TactilePressable
        haptic="selection"
        onPress={() => setOpen(true)}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? `Help: ${title}`}
        style={styles.helpBtn}>
        <HelpCircle size={size} color={colors.textMuted} strokeWidth={2.2} />
      </TactilePressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.popover} onPress={(e) => e.stopPropagation()}>
            <View style={styles.popoverHeader}>
              <Text style={styles.popoverTitle}>{title}</Text>
              <TactilePressable
                onPress={() => setOpen(false)}
                hitSlop={8}
                accessibilityLabel="Close help"
                style={styles.closeBtn}>
                <X size={16} color={colors.text} />
              </TactilePressable>
            </View>
            <Text style={styles.popoverBody}>{body}</Text>
            <TactilePressable onPress={() => setOpen(false)} style={styles.gotItBtn}>
              <Text style={styles.gotItText}>Got it</Text>
            </TactilePressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const createStyles = (colors: AppColors, typography: AppTypography) =>
  StyleSheet.create({
    helpBtn: {
      width: 24,
      height: 24,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.cardElevated,
      borderWidth: 1,
      borderColor: colors.border,
    },
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.55)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.lg,
    },
    popover: {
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
    popoverHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    popoverTitle: {
      ...typography.h3,
      flex: 1,
    },
    closeBtn: {
      width: 32,
      height: 32,
      borderRadius: radius.pill,
      backgroundColor: colors.cardElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    popoverBody: {
      ...typography.body,
      color: colors.textSecondary,
    },
    gotItBtn: {
      minHeight: 44,
      borderRadius: radius.pill,
      backgroundColor: colors.invertedBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    gotItText: {
      fontFamily: fontFamily.bold,
      fontSize: 14,
      color: colors.invertedText,
    },
  });
