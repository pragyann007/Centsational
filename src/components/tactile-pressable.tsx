import * as Haptics from 'expo-haptics';
import React, { useCallback } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

interface TactilePressableProps extends Omit<PressableProps, 'style'> {
  style?: StyleProp<ViewStyle>;
  haptic?: 'light' | 'selection' | 'medium' | 'none';
  scaleTo?: number;
  children: React.ReactNode;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function TactilePressable({
  style,
  haptic = 'light',
  scaleTo = 0.97,
  onPressIn,
  onPressOut,
  children,
  ...props
}: TactilePressableProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  const handlePressIn = useCallback(
    (e: Parameters<NonNullable<PressableProps['onPressIn']>>[0]) => {
      scale.set(withTiming(scaleTo, { duration: 100 }));
      if (process.env.EXPO_OS === 'ios' || process.env.EXPO_OS === 'android') {
        if (haptic === 'selection') {
          Haptics.selectionAsync().catch(() => {});
        } else if (haptic === 'light') {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        } else if (haptic === 'medium') {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        }
      }
      onPressIn?.(e);
    },
    [haptic, onPressIn, scale, scaleTo]
  );

  const handlePressOut = useCallback(
    (e: Parameters<NonNullable<PressableProps['onPressOut']>>[0]) => {
      scale.set(withTiming(1, { duration: 140 }));
      onPressOut?.(e);
    },
    [onPressOut, scale]
  );

  return (
    <AnimatedPressable
      pressRetentionOffset={{ top: 12, left: 12, right: 12, bottom: 12 }}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[animatedStyle, style]}
      {...props}>
      {children}
    </AnimatedPressable>
  );
}
