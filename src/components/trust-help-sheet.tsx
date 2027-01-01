import { Image } from 'expo-image';
import {
  Bell,
  Camera,
  HelpCircle,
  Lock,
  MessageSquare,
  ShieldCheck,
  X,
} from 'lucide-react-native';
import React from 'react';
import { Linking, Modal, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TactilePressable } from '@/components/tactile-pressable';
import { type AppColors, type AppTypography, fontFamily, radius, spacing } from '@/theme';
import { useAppTheme, useThemedStyles } from '@/theme/use-app-theme';

interface TrustHelpSheetProps {
  visible: boolean;
  onClose: () => void;
}

const FAQ_ITEMS = [
  {
    q: 'Why do Transfers not show in Spending?',
    a: 'Moving money between Cash, Bank, or Card settles a balance, not a new expense. Keeping transfers separate keeps your monthly spend accurate.',
  },
  {
    q: 'What happens when I delete a transaction?',
    a: 'Swiping left sends it to the 30-day Trash Bin with a 5-second Undo toast. You can restore or purge it anytime from More → Trash Bin.',
  },
  {
    q: 'How does Hide Amounts work?',
    a: 'Tap the eye icon on Home or in More to mask every balance, chart value, calendar cell, and export with ***.',
  },
];

export function TrustHelpSheet({ visible, onClose }: TrustHelpSheetProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const styles = useThemedStyles(createStyles);

  const handleSendFeedback = async () => {
    const subject = encodeURIComponent('Centsational Feedback');
    const body = encodeURIComponent(
      'App: Centsational v1.0.0\n\nWhat worked well or could be better:\n'
    );
    const mailtoUrl = `mailto:qortello@gmail.com?subject=${subject}&body=${body}`;
    try {
      const canOpen = await Linking.canOpenURL(mailtoUrl);
      if (canOpen) {
        await Linking.openURL(mailtoUrl);
        return;
      }
      await Share.share({
        title: 'Centsational Feedback',
        message: 'Centsational v1.0.0 Feedback:',
      });
    } catch {
      // Ignore share/mail cancellation
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}>
      <View
        style={[
          styles.root,
          { paddingTop: insets.top + spacing.md, paddingBottom: insets.bottom + spacing.lg },
        ]}>
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <Image
              source={require('@/images/app-icon-logo-icon-transparent-white.png')}
              style={styles.brandIcon}
              contentFit="contain"
              cachePolicy="memory-disk"
            />
            <Text style={styles.headerTitle}>Trust, Privacy &amp; Help</Text>
          </View>
          <TactilePressable
            onPress={onClose}
            hitSlop={10}
            accessibilityLabel="Close"
            style={styles.closeBtn}>
            <X size={18} color={colors.text} />
          </TactilePressable>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}>
          {/* Privacy Promise */}
          <View style={styles.card}>
            <View style={styles.cardHead}>
              <ShieldCheck size={18} color={colors.positive} strokeWidth={2.2} />
              <Text style={styles.cardTitle}>Centsational: Money Tracker App</Text>
            </View>
            <Text style={styles.cardBody}>
              Your transactions, wallets, budgets, and receipt photos never leave this phone.
              There are no user accounts, no cloud trackers, and no analytics SDKs.
            </Text>
            <View style={styles.noticePill}>
              <Lock size={13} color={colors.text} strokeWidth={2.2} />
              <Text style={styles.noticeText}>
                Centsational will never ask for bank logins or passwords.
              </Text>
            </View>
          </View>

          {/* Permission Explainers */}
          <View style={styles.sectionBlock}>
            <Text style={styles.eyebrow}>PERMISSIONS EXPLAINED</Text>
            <View style={styles.card}>
              <View style={styles.permRow}>
                <View style={styles.permIcon}>
                  <Bell size={16} color={colors.text} strokeWidth={2} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.permTitle}>Notifications (Optional)</Text>
                  <Text style={styles.permBody}>
                    Used only for your local daily Smart Reminder at your chosen time,
                    automatically skipped on days you already logged.
                  </Text>
                </View>
              </View>

              <View style={[styles.permRow, styles.rowDivider]}>
                <View style={styles.permIcon}>
                  <Camera size={16} color={colors.text} strokeWidth={2} />
                </View>
                <View style={styles.flex}>
                  <Text style={styles.permTitle}>Photo Library (Optional)</Text>
                  <Text style={styles.permBody}>
                    Used only when you attach a receipt photo to a transaction. Stored locally on
                    your device.
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* Help / FAQ */}
          <View style={styles.sectionBlock}>
            <Text style={styles.eyebrow}>QUICK HELP &amp; FAQ</Text>
            <View style={styles.card}>
              {FAQ_ITEMS.map((item, idx) => (
                <View key={item.q} style={[styles.faqItem, idx > 0 && styles.rowDivider]}>
                  <View style={styles.faqHead}>
                    <HelpCircle size={14} color={colors.textMuted} strokeWidth={2.2} />
                    <Text style={styles.faqQ}>{item.q}</Text>
                  </View>
                  <Text style={styles.faqA}>{item.a}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* Feedback */}
          <TactilePressable onPress={handleSendFeedback} style={styles.feedbackBtn}>
            <MessageSquare size={16} color={colors.invertedText} strokeWidth={2.4} />
            <Text style={styles.feedbackBtnText}>Send Feedback</Text>
          </TactilePressable>

          <Text style={styles.footerVersion}>
            Support: qortello@gmail.com • Centsational v1.0.0
          </Text>
        </ScrollView>
      </View>
    </Modal>
  );
}

const createStyles = (colors: AppColors, typography: AppTypography) =>
  StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.black,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  brandIcon: {
    width: 28,
    height: 16,
  },
  headerTitle: {
    ...typography.h3,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  sectionBlock: {
    gap: spacing.sm,
  },
  eyebrow: {
    fontFamily: fontFamily.semibold,
    fontSize: 11,
    letterSpacing: 0.8,
    color: colors.textMuted,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  cardTitle: {
    fontFamily: fontFamily.semibold,
    fontSize: 15,
    color: colors.text,
  },
  cardBody: {
    fontFamily: fontFamily.regular,
    fontSize: 13,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  noticePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.cardElevated,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  noticeText: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.text,
  },
  permRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  permIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flex: {
    flex: 1,
    gap: 2,
  },
  permTitle: {
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    color: colors.text,
  },
  permBody: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.textMuted,
  },
  faqItem: {
    gap: 4,
  },
  faqHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  faqQ: {
    flex: 1,
    fontFamily: fontFamily.semibold,
    fontSize: 13,
    color: colors.text,
  },
  faqA: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    lineHeight: 18,
    color: colors.textMuted,
    paddingLeft: 20,
  },
  feedbackBtn: {
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  feedbackBtnText: {
    fontFamily: fontFamily.bold,
    fontSize: 15,
    color: colors.invertedText,
  },
  footerVersion: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    color: colors.textSubtle,
    textAlign: 'center',
  },
});
