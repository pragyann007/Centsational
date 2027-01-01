import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ArrowLeft, ArrowRight, Check, Search } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { FadeInRight, FadeOutLeft } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CategoryIcon, WalletIcon } from '@/components/category-icon';
import { Numpad } from '@/components/numpad';
import { TactilePressable } from '@/components/tactile-pressable';
import { STARTER_CATEGORIES, WALLET_TEMPLATES } from '@/constants/categories';
import { useAppStore } from '@/store/app-store';
import { type AppColors, type AppTypography, fontFamily, radius, spacing } from '@/theme';
import { useAppTheme, useThemedStyles } from '@/theme/use-app-theme';
import type { CategoryId, CurrencyCode, Wallet, WalletType } from '@/types/finance';
import {
  CURRENCIES,
  formatMinorUnits,
  getCurrencyMeta,
  parseMajorToMinor,
} from '@/utils/money';

const TOTAL_STEPS = 4;

const DEFAULT_FIRST_AMOUNTS: Record<string, string> = {
  coffee: '150',
  lunch: '350',
  bus: '50',
};

const FIRST_SPEND_CATEGORIES = STARTER_CATEGORIES.filter(
  (c) => c.type === 'expense' || c.type === 'both'
);

export function OnboardingScreen() {
  const insets = useSafeAreaInsets();
  const { completeOnboarding } = useAppStore();
  const { colors } = useAppTheme();
  const styles = useThemedStyles(createStyles);

  const [step, setStep] = useState<number>(1);
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>('NPR');
  const [currencyQuery, setCurrencyQuery] = useState('');

  // Step 3: selected wallet types & their raw input strings
  const [selectedWallets, setSelectedWallets] = useState<Record<WalletType, boolean>>({
    cash: true,
    bank: true,
    ewallet: false,
    card: false,
    loan: false,
  });
  const [walletInputs, setWalletInputs] = useState<Record<WalletType, string>>({
    cash: '2500',
    bank: '15000',
    ewallet: '',
    card: '',
    loan: '',
  });

  // Step 4: first spend
  const [firstCategory, setFirstCategory] = useState<CategoryId>('coffee');
  const [firstAmountRaw, setFirstAmountRaw] = useState<string>('150');

  const filteredCurrencies = useMemo(() => {
    const q = currencyQuery.trim().toLowerCase();
    if (!q) return CURRENCIES;
    return CURRENCIES.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.symbol.toLowerCase().includes(q)
    );
  }, [currencyQuery]);

  const buildWallets = (): Wallet[] => {
    const list: Wallet[] = [];
    for (const tpl of WALLET_TEMPLATES) {
      if (selectedWallets[tpl.type]) {
        list.push({
          id: `wal-${tpl.type}`,
          name: tpl.label,
          type: tpl.type,
          balanceMinor: parseMajorToMinor(walletInputs[tpl.type] || '0', currencyCode),
        });
      }
    }
    if (list.length === 0) {
      list.push({
        id: 'wal-cash',
        name: 'Cash',
        type: 'cash',
        balanceMinor: 0,
      });
    }
    return list;
  };

  const handleFinish = (withFirstSpend: boolean) => {
    const wallets = buildWallets();
    const firstAmountMinor = withFirstSpend
      ? parseMajorToMinor(firstAmountRaw, currencyCode)
      : 0;

    if (process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    }

    completeOnboarding({
      currencyCode,
      wallets,
      firstTransaction:
        withFirstSpend && firstAmountMinor > 0
          ? {
              type: 'expense',
              amountMinor: firstAmountMinor,
              categoryId: firstCategory,
              walletId: wallets[0].id,
              note: 'First vibe',
            }
          : undefined,
    });

    router.replace('/');
  };

  const toggleWallet = (type: WalletType) => {
    setSelectedWallets((prev) => ({ ...prev, [type]: !prev[type] }));
  };

  const currencyMeta = getCurrencyMeta(currencyCode);
  const firstAmountMinor = parseMajorToMinor(firstAmountRaw, currencyCode);

  return (
    <View
      style={[
        styles.root,
        { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + spacing.lg },
      ]}>
      {/* Minimal Top Progress Bar + Skip */}
      <View style={styles.topBar}>
        <View style={styles.topLeft}>
          {step > 1 ? (
            <TactilePressable
              onPress={() => setStep((s) => Math.max(1, s - 1))}
              hitSlop={10}
              accessibilityLabel="Previous step"
              style={styles.backBtn}>
              <ArrowLeft size={20} color={colors.text} strokeWidth={2.2} />
            </TactilePressable>
          ) : (
            <View style={styles.backPlaceholder} />
          )}
        </View>

        <View style={styles.progressTrack}>
          {Array.from({ length: TOTAL_STEPS }).map((_, i) => {
            const active = i + 1 <= step;
            return (
              <View
                key={i}
                style={[styles.progressSegment, active && styles.progressSegmentActive]}
              />
            );
          })}
        </View>

        <View style={styles.topRight}>
          {step < TOTAL_STEPS ? (
            <TactilePressable
              onPress={() => handleFinish(false)}
              hitSlop={10}
              style={styles.skipBtn}>
              <Text style={styles.skipText}>Skip</Text>
            </TactilePressable>
          ) : (
            <View style={styles.backPlaceholder} />
          )}
        </View>
      </View>

      {/* Step Content */}
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={process.env.EXPO_OS === 'ios' ? 'padding' : undefined}>
        {step === 1 && (
          <Animated.View
            key="step-1"
            entering={FadeInRight.duration(220)}
            exiting={FadeOutLeft.duration(160)}
            style={styles.stepOneContainer}>
            <View style={styles.heroLogoWrap}>
              <Image
                source={require('@/images/app-main-full-logo-white-transparent.png')}
                style={styles.heroLogo}
                contentFit="contain"
              />
            </View>

            <View style={styles.stepOneCopy}>
              <View style={styles.badgePill}>
                <Text style={styles.badgeText}>Centsational: Money Tracker App</Text>
              </View>
              <Text style={styles.heroHeadline}>Make sense of your cents ! </Text>
              <Text style={styles.heroSubtext}>
                Every cent accounted for.
              </Text>
            </View>

            <View style={styles.bottomAction}>
              <TactilePressable
                onPress={() => setStep(2)}
                style={styles.primaryCta}
                haptic="medium">
                <Text style={styles.primaryCtaText}>Let&apos;s roll!</Text>
              </TactilePressable>
            </View>
          </Animated.View>
        )}

        {step === 2 && (
          <Animated.View
            key="step-2"
            entering={FadeInRight.duration(220)}
            exiting={FadeOutLeft.duration(160)}
            style={styles.stepContainer}>
            <View style={styles.headerBlock}>
              <Text style={styles.stepTitle}>What currency runs your life?</Text>
              <Text style={styles.stepSubtitle}>
                You can always switch later in settings.
              </Text>
            </View>

            <View style={styles.searchBox}>
              <Search size={18} color={colors.textMuted} strokeWidth={2} />
              <TextInput
                value={currencyQuery}
                onChangeText={setCurrencyQuery}
                placeholder="Search NPR, USD, EUR..."
                placeholderTextColor={colors.textSubtle}
                style={styles.searchInput}
                autoCapitalize="characters"
                returnKeyType="done"
              />
            </View>

            <ScrollView
              style={styles.flex}
              contentContainerStyle={styles.currencyGrid}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              {filteredCurrencies.map((item) => {
                const isSelected = item.code === currencyCode;
                return (
                  <TactilePressable
                    key={item.code}
                    haptic="selection"
                    onPress={() => setCurrencyCode(item.code)}
                    style={[styles.currencyCard, isSelected && styles.currencyCardActive]}>
                    <View style={styles.currencyTopRow}>
                      <Text style={styles.currencyFlag}>{item.flag}</Text>
                      <Text
                        style={[
                          styles.currencySymbol,
                          isSelected && styles.currencyTextActive,
                        ]}>
                        {item.symbol}
                      </Text>
                    </View>
                    <Text
                      style={[styles.currencyCode, isSelected && styles.currencyTextActive]}>
                      {item.code}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.currencyName, isSelected && styles.currencySubActive]}>
                      {item.name}
                    </Text>
                  </TactilePressable>
                );
              })}
            </ScrollView>

            <View style={styles.bottomAction}>
              <TactilePressable onPress={() => setStep(3)} style={styles.primaryCta}>
                <Text style={styles.primaryCtaText}>Next: Wallets</Text>
              </TactilePressable>
            </View>
          </Animated.View>
        )}

        {step === 3 && (
          <Animated.View
            key="step-3"
            entering={FadeInRight.duration(220)}
            exiting={FadeOutLeft.duration(160)}
            style={styles.stepContainer}>
            <View style={styles.headerRow}>
              <View style={styles.headerBlockFlex}>
                <Text style={styles.stepTitle}>Where does your money live?</Text>
                <Text style={styles.stepSubtitle}>
                  Pick your active spots & drop a rough starting balance.
                </Text>
              </View>
              <Image
                source={require('@/images/app-icon-logo-icon-transparent-white.png')}
                style={styles.headerMark}
                contentFit="contain"
              />
            </View>

            <ScrollView
              style={styles.flex}
              contentContainerStyle={styles.walletList}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              {WALLET_TEMPLATES.map((tpl) => {
                const active = selectedWallets[tpl.type];
                return (
                  <View
                    key={tpl.type}
                    style={[styles.walletCard, active && styles.walletCardActive]}>
                    <TactilePressable
                      haptic="selection"
                      onPress={() => toggleWallet(tpl.type)}
                      style={styles.walletCardHeader}>
                      <View style={styles.walletIconBox}>
                        <WalletIcon
                          type={tpl.type}
                          size={18}
                          color={active ? colors.invertedText : colors.text}
                        />
                      </View>
                      <View style={styles.walletMeta}>
                        <Text style={styles.walletLabel}>{tpl.label}</Text>
                        <Text style={styles.walletSub}>{tpl.subtitle}</Text>
                      </View>
                      <View style={[styles.checkCircle, active && styles.checkCircleActive]}>
                        {active && <Check size={14} color={colors.invertedText} strokeWidth={3} />}
                      </View>
                    </TactilePressable>

                    {active && (
                      <View style={styles.walletInputRow}>
                        <Text style={styles.walletCurrencyTag}>{currencyMeta.symbol}</Text>
                        <TextInput
                          value={walletInputs[tpl.type]}
                          onChangeText={(txt) =>
                            setWalletInputs((prev) => ({
                              ...prev,
                              [tpl.type]: txt.replace(/[^0-9.]/g, ''),
                            }))
                          }
                          placeholder="0"
                          placeholderTextColor={colors.textSubtle}
                          keyboardType="decimal-pad"
                          style={styles.walletBalanceInput}
                        />
                      </View>
                    )}
                  </View>
                );
              })}
            </ScrollView>

            <View style={styles.bottomAction}>
              <TactilePressable onPress={() => setStep(4)} style={styles.primaryCta}>
                <Text style={styles.primaryCtaText}>Almost there!</Text>
              </TactilePressable>
            </View>
          </Animated.View>
        )}

        {step === 4 && (
          <Animated.View
            key="step-4"
            entering={FadeInRight.duration(220)}
            exiting={FadeOutLeft.duration(160)}
            style={styles.stepContainer}>
            <View style={styles.headerBlock}>
              <Text style={styles.stepTitle}>Drop your first spend (takes 3 sec).</Text>
              <Text style={styles.stepSubtitle}>
                Tap a preset or punch in whatever you bought today.
              </Text>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.presetScroll}
              contentContainerStyle={styles.presetRow}>
              {FIRST_SPEND_CATEGORIES.map((cat) => {
                const selected = firstCategory === cat.id;
                return (
                  <TactilePressable
                    key={cat.id}
                    haptic="selection"
                    onPress={() => {
                      setFirstCategory(cat.id);
                      if (DEFAULT_FIRST_AMOUNTS[cat.id]) {
                        setFirstAmountRaw(DEFAULT_FIRST_AMOUNTS[cat.id]);
                      }
                    }}
                    style={[styles.presetChip, selected && styles.presetChipActive]}>
                    <CategoryIcon
                      categoryId={cat.id}
                      category={cat}
                      size={16}
                      color={selected ? colors.invertedText : colors.text}
                    />
                    <Text
                      style={[styles.presetLabel, selected && styles.presetLabelActive]}>
                      {cat.label}
                    </Text>
                  </TactilePressable>
                );
              })}
            </ScrollView>

            <View style={styles.amountDisplayCard}>
              <Text style={styles.amountEyebrow}>
                {(FIRST_SPEND_CATEGORIES.find((c) => c.id === firstCategory)?.label ?? firstCategory).toUpperCase()} • {currencyCode}
              </Text>
              <Text style={styles.amountBig} selectable>
                {firstAmountMinor > 0
                  ? formatMinorUnits(firstAmountMinor, currencyCode)
                  : `${currencyMeta.symbol} 0`}
              </Text>
            </View>

            <View style={styles.numpadWrap}>
              <Numpad
                value={firstAmountRaw}
                onChange={setFirstAmountRaw}
                showOperators={false}
                compact
              />
            </View>

            <View style={styles.stepFourActions}>
              <TactilePressable
                onPress={() => handleFinish(true)}
                style={[styles.primaryCta, styles.primaryCtaRow]}
                haptic="medium">
                <Text style={styles.primaryCtaText}>Save &amp; Start</Text>
                <ArrowRight size={18} color={colors.invertedText} strokeWidth={2.5} />
              </TactilePressable>

              <TactilePressable
                onPress={() => handleFinish(false)}
                style={styles.laterLink}
                hitSlop={8}>
                <Text style={styles.laterLinkText}>I&apos;ll do it later</Text>
              </TactilePressable>
            </View>
          </Animated.View>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const createStyles = (colors: AppColors, typography: AppTypography) =>
  StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.black,
    paddingHorizontal: spacing.lg,
  },
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
    minHeight: 44,
  },
  topLeft: {
    width: 56,
    alignItems: 'flex-start',
  },
  topRight: {
    width: 56,
    alignItems: 'flex-end',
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
  backPlaceholder: {
    width: 44,
    height: 44,
  },
  progressTrack: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: spacing.md,
  },
  progressSegment: {
    flex: 1,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
  },
  progressSegmentActive: {
    backgroundColor: colors.text,
  },
  skipBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  skipText: {
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    color: colors.textMuted,
  },
  stepOneContainer: {
    flex: 1,
    justifyContent: 'space-between',
  },
  heroLogoWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.lg,
  },
  heroLogo: {
    width: '86%',
    height: 150,
  },
  stepOneCopy: {
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  badgePill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  badgeText: {
    fontFamily: fontFamily.semibold,
    fontSize: 11,
    letterSpacing: 0.8,
    color: colors.textSecondary,
  },
  heroHeadline: {
    ...typography.hero,
  },
  heroSubtext: {
    ...typography.body,
    color: colors.textMuted,
  },
  stepContainer: {
    flex: 1,
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  headerBlockFlex: {
    flex: 1,
    gap: spacing.xs,
  },
  headerBlock: {
    gap: spacing.xs,
  },
  headerMark: {
    width: 38,
    height: 38,
    borderRadius: radius.sm,
  },
  stepTitle: {
    ...typography.h1,
  },
  stepSubtitle: {
    ...typography.body,
    color: colors.textMuted,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    borderCurve: 'continuous',
    paddingHorizontal: spacing.md,
    minHeight: 48,
  },
  searchInput: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: 15,
    color: colors.text,
    paddingVertical: spacing.sm,
  },
  currencyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingBottom: spacing.lg,
  },
  currencyCard: {
    width: '48.5%',
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    padding: spacing.md,
    gap: 2,
  },
  currencyCardActive: {
    backgroundColor: colors.invertedBg,
    borderColor: colors.invertedBg,
  },
  currencyTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  currencyFlag: {
    fontSize: 20,
  },
  currencySymbol: {
    fontFamily: fontFamily.bold,
    fontSize: 15,
    color: colors.textMuted,
  },
  currencyCode: {
    fontFamily: fontFamily.bold,
    fontSize: 18,
    color: colors.text,
  },
  currencyName: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: colors.textMuted,
  },
  currencyTextActive: {
    color: colors.invertedText,
  },
  currencySubActive: {
    color: '#3A3A3C',
  },
  walletList: {
    gap: spacing.md,
    paddingBottom: spacing.lg,
  },
  walletCard: {
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    padding: spacing.md,
    gap: spacing.md,
  },
  walletCardActive: {
    borderColor: colors.text,
    backgroundColor: colors.cardElevated,
  },
  walletCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 44,
  },
  walletIconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.invertedBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletMeta: {
    flex: 1,
  },
  walletLabel: {
    fontFamily: fontFamily.semibold,
    fontSize: 16,
    color: colors.text,
  },
  walletSub: {
    fontFamily: fontFamily.regular,
    fontSize: 12,
    color: colors.textMuted,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleActive: {
    backgroundColor: colors.invertedBg,
    borderColor: colors.invertedBg,
  },
  walletInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.black,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    minHeight: 46,
  },
  walletCurrencyTag: {
    fontFamily: fontFamily.bold,
    fontSize: 15,
    color: colors.textMuted,
  },
  walletBalanceInput: {
    flex: 1,
    fontFamily: fontFamily.bold,
    fontSize: 17,
    fontVariant: ['tabular-nums'],
    color: colors.text,
    paddingVertical: spacing.xs,
  },
  presetScroll: {
    flexGrow: 0,
  },
  presetRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: 2,
  },
  presetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  presetChipActive: {
    backgroundColor: colors.invertedBg,
    borderColor: colors.invertedBg,
  },
  presetLabel: {
    fontFamily: fontFamily.semibold,
    fontSize: 14,
    color: colors.text,
  },
  presetLabelActive: {
    color: colors.invertedText,
  },
  amountDisplayCard: {
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    gap: 2,
  },
  amountEyebrow: {
    fontFamily: fontFamily.semibold,
    fontSize: 11,
    letterSpacing: 1,
    color: colors.textMuted,
  },
  amountBig: {
    ...typography.amountHero,
  },
  numpadWrap: {
    marginTop: spacing.xs,
  },
  stepFourActions: {
    gap: spacing.sm,
    marginTop: 'auto',
  },
  bottomAction: {
    paddingTop: spacing.sm,
  },
  primaryCta: {
    minHeight: 54,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
  },
  primaryCtaRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  primaryCtaText: {
    fontFamily: fontFamily.bold,
    fontSize: 16,
    color: colors.invertedText,
  },
  laterLink: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  laterLinkText: {
    fontFamily: fontFamily.medium,
    fontSize: 14,
    color: colors.textMuted,
  },
});
