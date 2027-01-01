import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react-native';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated, {
  FadeIn,
  useReducedMotion,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TactilePressable } from '@/components/tactile-pressable';
import { useAppStore } from '@/store/app-store';
import { colors, fontFamily, radius, spacing, typography } from '@/theme';

import { GUIDE_STEPS, type GuideStepConfig } from './guide-steps';

const TOTAL_STEPS = GUIDE_STEPS.length;

function triggerHaptic(kind: 'selection' | 'success') {
  if (process.env.EXPO_OS !== 'ios' && process.env.EXPO_OS !== 'android') return;
  if (kind === 'success') {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  } else {
    Haptics.selectionAsync().catch(() => {});
  }
}

export function GuideScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const { markAppTourSeen } = useAppStore();

  const listRef = useRef<FlatList<GuideStepConfig>>(null);
  const [stepIndex, setStepIndex] = useState(0);

  // Ensure hardware back / swipe dismissal also persists hasSeenAppTour
  useEffect(() => {
    return () => {
      markAppTourSeen();
    };
  }, [markAppTourSeen]);

  const finishTour = useCallback(
    (isComplete: boolean) => {
      triggerHaptic(isComplete ? 'success' : 'selection');
      markAppTourSeen();
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/');
      }
    },
    [markAppTourSeen]
  );

  const goToStep = useCallback(
    (nextIndex: number) => {
      const clamped = Math.max(0, Math.min(TOTAL_STEPS - 1, nextIndex));
      if (clamped === stepIndex) return;
      triggerHaptic('selection');
      setStepIndex(clamped);
      listRef.current?.scrollToIndex({ index: clamped, animated: !reducedMotion });
    },
    [reducedMotion, stepIndex]
  );

  const handleMomentumEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (width <= 0) return;
      const next = Math.round(e.nativeEvent.contentOffset.x / width);
      const clamped = Math.max(0, Math.min(TOTAL_STEPS - 1, next));
      if (clamped !== stepIndex) {
        triggerHaptic('selection');
        setStepIndex(clamped);
      }
    },
    [stepIndex, width]
  );

  const getItemLayout = useCallback(
    (_data: ArrayLike<GuideStepConfig> | null | undefined, index: number) => ({
      length: width,
      offset: width * index,
      index,
    }),
    [width]
  );

  const renderItem = useCallback(
    ({ item }: { item: GuideStepConfig }) => (
      <View style={[styles.slide, { width }]}>
        <Animated.View
          entering={reducedMotion ? undefined : FadeIn.duration(220)}
          style={styles.slideInner}>
          <Text style={styles.eyebrow}>{item.eyebrow}</Text>
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.subtitle}>{item.subtitle}</Text>

          <View style={styles.visualWrap}>{item.renderVisual()}</View>

          <View style={styles.bulletList}>
            {item.bullets.map((line) => (
              <View key={line} style={styles.bulletRow}>
                <View style={styles.bulletDot} />
                <Text style={styles.bulletText}>{line}</Text>
              </View>
            ))}
          </View>
        </Animated.View>
      </View>
    ),
    [reducedMotion, width]
  );

  const keyExtractor = useCallback((item: GuideStepConfig) => item.id, []);
  const isLastStep = stepIndex === TOTAL_STEPS - 1;

  return (
    <View
      style={[
        styles.root,
        {
          paddingTop: insets.top + spacing.sm,
          paddingBottom: insets.bottom + spacing.lg,
        },
      ]}>
      {/* Top Bar: Brand + Step Counter + Skip */}
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <Image
            source={require('@/images/app-icon-logo-icon-transparent-white.png')}
            style={styles.brandIcon}
            contentFit="contain"
            cachePolicy="memory-disk"
          />
          <Text style={styles.stepCounter}>
            HOW IT WORKS • {stepIndex + 1}/{TOTAL_STEPS}
          </Text>
        </View>

        <TactilePressable
          onPress={() => finishTour(false)}
          hitSlop={10}
          haptic="light"
          accessibilityLabel="Skip tour"
          style={styles.skipBtn}>
          <Text style={styles.skipText}>Skip</Text>
        </TactilePressable>
      </View>

      {/* Swipeable Steps */}
      <FlatList
        ref={listRef}
        data={GUIDE_STEPS}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        getItemLayout={getItemLayout}
        onMomentumScrollEnd={handleMomentumEnd}
        initialNumToRender={2}
        windowSize={3}
        style={styles.pager}
      />

      {/* Step Indicator Pills */}
      <View style={styles.indicatorRow}>
        {GUIDE_STEPS.map((step, idx) => {
          const active = idx === stepIndex;
          return (
            <TactilePressable
              key={step.id}
              onPress={() => goToStep(idx)}
              hitSlop={8}
              accessibilityLabel={`Go to step ${idx + 1}`}
              style={[styles.pill, active && styles.pillActive]}>
              <View />
            </TactilePressable>
          );
        })}
      </View>

      {/* Bottom Navigation Controls */}
      <View style={styles.footer}>
        {stepIndex > 0 ? (
          <TactilePressable
            onPress={() => goToStep(stepIndex - 1)}
            haptic="light"
            style={styles.backBtn}>
            <ArrowLeft size={16} color={colors.text} strokeWidth={2.2} />
            <Text style={styles.backBtnText}>Back</Text>
          </TactilePressable>
        ) : (
          <View style={styles.backSpacer} />
        )}

        <TactilePressable
          onPress={() => (isLastStep ? finishTour(true) : goToStep(stepIndex + 1))}
          haptic={isLastStep ? 'medium' : 'light'}
          style={styles.primaryBtn}>
          <Text style={styles.primaryBtnText}>{isLastStep ? 'Got it' : 'Next'}</Text>
          {isLastStep ? (
            <Check size={16} color={colors.invertedText} strokeWidth={2.5} />
          ) : (
            <ArrowRight size={16} color={colors.invertedText} strokeWidth={2.5} />
          )}
        </TactilePressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.black,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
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
  stepCounter: {
    fontFamily: fontFamily.semibold,
    fontSize: 11,
    letterSpacing: 0.7,
    color: colors.textMuted,
    fontVariant: ['tabular-nums'],
  },
  skipBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  skipText: {
    fontFamily: fontFamily.semibold,
    fontSize: 13,
    color: colors.textSecondary,
  },
  pager: {
    flex: 1,
  },
  slide: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  slideInner: {
    gap: spacing.md,
  },
  eyebrow: {
    fontFamily: fontFamily.semibold,
    fontSize: 12,
    letterSpacing: 0.8,
    color: colors.textMuted,
  },
  title: {
    ...typography.h1,
    fontSize: 30,
    lineHeight: 36,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
  },
  visualWrap: {
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  bulletList: {
    gap: spacing.sm,
    paddingTop: spacing.xs,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  bulletDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: colors.text,
  },
  bulletText: {
    flex: 1,
    fontFamily: fontFamily.medium,
    fontSize: 13,
    lineHeight: 19,
    color: colors.textMuted,
  },
  indicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
  },
  pill: {
    width: 8,
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.borderStrong,
  },
  pillActive: {
    width: 24,
    backgroundColor: colors.invertedBg,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  backSpacer: {
    width: 96,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 50,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  backBtnText: {
    fontFamily: fontFamily.semibold,
    fontSize: 15,
    color: colors.text,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 50,
    borderRadius: radius.pill,
    backgroundColor: colors.invertedBg,
  },
  primaryBtnText: {
    fontFamily: fontFamily.bold,
    fontSize: 15,
    color: colors.invertedText,
  },
});
