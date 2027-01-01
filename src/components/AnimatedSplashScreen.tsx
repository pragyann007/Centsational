import { Image } from 'expo-image';
import React, { useCallback, useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { fontFamily, spacing } from '@/theme';

interface AnimatedSplashScreenProps {
  isAppReady: boolean;
  onMountReady?: () => void;
  onAnimationComplete: () => void;
}

const RING_CANVAS_SIZE = 340;
const RING_CENTER = RING_CANVAS_SIZE / 2;

export function AnimatedSplashScreen({
  isAppReady,
  onMountReady,
  onAnimationComplete,
}: AnimatedSplashScreenProps) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const hasExitedRef = useRef(false);
  const hasSignaledMountRef = useRef(false);
  const hasCompletedRef = useRef(false);

  const finishOnce = useCallback(() => {
    if (hasCompletedRef.current) return;
    hasCompletedRef.current = true;
    onAnimationComplete();
  }, [onAnimationComplete]);

  const overlayOpacity = useSharedValue(1);
  const logoOpacity = useSharedValue(reducedMotion ? 1 : 0.85);
  const logoScale = useSharedValue(reducedMotion ? 1 : 0.82);
  const metaOpacity = useSharedValue(reducedMotion ? 1 : 0);

  const cwDeg = useSharedValue(0);
  const ccwDeg = useSharedValue(0);
  const ringPulse = useSharedValue(1);
  const spinnerDeg = useSharedValue(0);

  // Start entrance + continuous 60fps UI-thread loops
  useEffect(() => {
    if (reducedMotion) {
      logoOpacity.set(1);
      logoScale.set(1);
      metaOpacity.set(1);
      return;
    }

    logoOpacity.set(withTiming(1, { duration: 360, easing: Easing.out(Easing.cubic) }));
    logoScale.set(
      withSequence(
        withSpring(1.06, { damping: 14, stiffness: 150, mass: 0.8 }),
        withSpring(1, { damping: 16, stiffness: 140, mass: 0.9 })
      )
    );
    metaOpacity.set(withDelay(240, withTiming(1, { duration: 400 })));

    cwDeg.set(
      withRepeat(withTiming(360, { duration: 28000, easing: Easing.linear }), -1, false)
    );
    ccwDeg.set(
      withRepeat(withTiming(-360, { duration: 36000, easing: Easing.linear }), -1, false)
    );
    ringPulse.set(
      withRepeat(
        withTiming(0.65, { duration: 3200, easing: Easing.inOut(Easing.ease) }),
        -1,
        true
      )
    );
    spinnerDeg.set(
      withRepeat(withTiming(360, { duration: 950, easing: Easing.linear }), -1, false)
    );
  }, [ccwDeg, cwDeg, logoOpacity, logoScale, metaOpacity, reducedMotion, ringPulse, spinnerDeg]);

  // Smooth exit when app is ready
  useEffect(() => {
    if (!isAppReady || hasExitedRef.current) return;
    hasExitedRef.current = true;

    const minDisplayMs = reducedMotion ? 200 : 1500;
    const timer = setTimeout(() => {
      overlayOpacity.set(
        withTiming(
          0,
          { duration: reducedMotion ? 140 : 320, easing: Easing.out(Easing.cubic) },
          (finished) => {
            if (finished) {
              scheduleOnRN(finishOnce);
            }
          }
        )
      );
    }, minDisplayMs);

    // Safety fallback if Reanimated fade callback is interrupted
    const safetyTimer = setTimeout(() => {
      finishOnce();
    }, minDisplayMs + 600);

    return () => {
      clearTimeout(timer);
      clearTimeout(safetyTimer);
    };
  }, [finishOnce, isAppReady, overlayOpacity, reducedMotion]);

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.get(),
  }));

  const logoWrapStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.get(),
    transform: [{ scale: logoScale.get() }],
  }));

  const metaStyle = useAnimatedStyle(() => ({
    opacity: metaOpacity.get(),
  }));

  const cwRingStyle = useAnimatedStyle(() => ({
    opacity: ringPulse.get(),
    transform: [{ rotate: `${cwDeg.get()}deg` }],
  }));

  const ccwRingStyle = useAnimatedStyle(() => ({
    opacity: ringPulse.get(),
    transform: [{ rotate: `${ccwDeg.get()}deg` }],
  }));

  const spinnerStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spinnerDeg.get()}deg` }],
  }));

  return (
    <Animated.View
      pointerEvents="auto"
      onLayout={() => {
        if (!hasSignaledMountRef.current) {
          hasSignaledMountRef.current = true;
          onMountReady?.();
        }
      }}
      style={[
        styles.root,
        { paddingTop: insets.top, paddingBottom: insets.bottom + spacing.lg },
        overlayStyle,
      ]}>
      {/* Subtle matte centerpiece backdrop */}
      <View style={styles.matteCenterBackdrop} />

      {/* Center Stage: Geometric Rings + Logo + Tagline */}
      <View style={styles.centerStage}>
        <View style={styles.ringContainer}>
          {/* Outer clockwise ring */}
          <Animated.View style={[styles.ringLayer, cwRingStyle]}>
            <Svg width={RING_CANVAS_SIZE} height={RING_CANVAS_SIZE}>
              <Circle
                cx={RING_CENTER}
                cy={RING_CENTER}
                r={156}
                stroke="rgba(255,255,255,0.07)"
                strokeWidth={1}
                fill="none"
              />
              <Circle
                cx={RING_CENTER}
                cy={RING_CENTER}
                r={136}
                stroke="rgba(255,255,255,0.11)"
                strokeWidth={1}
                strokeDasharray="10 14"
                fill="none"
              />
              <Path
                d={`M ${RING_CENTER} 14 A 156 156 0 0 1 ${RING_CANVAS_SIZE - 14} ${RING_CENTER}`}
                stroke="rgba(255,255,255,0.14)"
                strokeWidth={1.25}
                strokeLinecap="round"
                fill="none"
              />
            </Svg>
          </Animated.View>

          {/* Inner counter-clockwise ring */}
          <Animated.View style={[styles.ringLayer, ccwRingStyle]}>
            <Svg width={RING_CANVAS_SIZE} height={RING_CANVAS_SIZE}>
              <Circle
                cx={RING_CENTER}
                cy={RING_CENTER}
                r={110}
                stroke="rgba(255,255,255,0.08)"
                strokeWidth={1}
                fill="none"
              />
              <Circle
                cx={RING_CENTER}
                cy={RING_CENTER}
                r={88}
                stroke="rgba(255,255,255,0.06)"
                strokeWidth={1}
                strokeDasharray="4 10"
                fill="none"
              />
              <Path
                d={`M ${RING_CENTER - 110} ${RING_CENTER} A 110 110 0 0 0 ${RING_CENTER} ${RING_CENTER + 110}`}
                stroke="rgba(255,255,255,0.12)"
                strokeWidth={1.25}
                strokeLinecap="round"
                fill="none"
              />
            </Svg>
          </Animated.View>

          {/* Subtle clean soft white glow behind logo */}
          <View style={styles.logoGlow} />

          {/* Real Brand Logo */}
          <Animated.View style={[styles.logoWrap, logoWrapStyle]}>
            <Image
              source={require('@/images/app-main-full-logo-white-transparent.png')}
              style={styles.logo}
              contentFit="contain"
              cachePolicy="memory-disk"
            />
          </Animated.View>
        </View>

        <Animated.Text style={[styles.tagline, metaStyle]}>
          Smart Money. Sensational Growth.
        </Animated.Text>
      </View>

      {/* Footer: Thin circular loader + Branding */}
      <Animated.View style={[styles.footer, metaStyle]}>
        <View style={styles.loaderRow}>
          <Animated.View style={spinnerStyle}>
            <Svg width={18} height={18} viewBox="0 0 18 18">
              <Circle
                cx={9}
                cy={9}
                r={7}
                stroke="rgba(226,232,240,0.2)"
                strokeWidth={1.6}
                fill="none"
              />
              <Path
                d="M 9 2 A 7 7 0 0 1 16 9"
                stroke="#E2E8F0"
                strokeWidth={1.6}
                strokeLinecap="round"
                fill="none"
              />
            </Svg>
          </Animated.View>
          <Text style={styles.loadingText}>Loading...</Text>
        </View>

        <Text style={styles.poweredBy}>Powered by Qortello</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    zIndex: 999,
    backgroundColor: '#040507',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  matteCenterBackdrop: {
    position: 'absolute',
    width: 360,
    height: 360,
    borderRadius: 180,
    top: '28%',
    backgroundColor: '#0B0C0E',
    opacity: 0.75,
  },
  centerStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  ringContainer: {
    width: RING_CANVAS_SIZE,
    height: RING_CANVAS_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringLayer: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoGlow: {
    position: 'absolute',
    width: 148,
    height: 148,
    borderRadius: 74,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  logoWrap: {
    width: 168,
    height: 168,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 160,
    height: 160,
  },
  tagline: {
    fontFamily: fontFamily.medium,
    fontSize: 13,
    letterSpacing: 1.1,
    color: '#94A3B8',
    textAlign: 'center',
  },
  footer: {
    alignItems: 'center',
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },
  loaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  loadingText: {
    fontFamily: fontFamily.medium,
    fontSize: 12,
    letterSpacing: 0.4,
    color: '#E2E8F0',
  },
  poweredBy: {
    fontFamily: fontFamily.medium,
    fontSize: 11,
    letterSpacing: 0.6,
    color: '#64748B',
  },
});
