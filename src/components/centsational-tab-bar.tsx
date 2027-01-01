import { BarChart2, Home, Plus, Shapes, Target, WalletCards } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useQuickAdd } from '@/components/quick-add-sheet';
import { TactilePressable } from '@/components/tactile-pressable';
import { type AppColors, fontFamily, radius, spacing } from '@/theme';
import { useAppTheme, useThemedStyles } from '@/theme/use-app-theme';

interface CentsationalTabBarProps {
  state: {
    index: number;
    routes: { key: string; name: string }[];
  };
  emitter: {
    emit: (event: {
      type: 'tabPress';
      target: string;
      canPreventDefault: true;
    }) => { defaultPrevented: boolean };
  };
  navigateToTab: (routeKey: string) => void;
}

const TAB_CONFIG: Record<
  string,
  { label: string; renderIcon: (color: string, active: boolean) => React.ReactNode }
> = {
  index: {
    label: 'Home',
    renderIcon: (color, active) => (
      <Home size={19} color={color} strokeWidth={active ? 2.4 : 1.9} />
    ),
  },
  stats: {
    label: 'Stats',
    renderIcon: (color, active) => (
      <BarChart2 size={19} color={color} strokeWidth={active ? 2.4 : 1.9} />
    ),
  },
  categories: {
    label: 'Categories',
    renderIcon: (color, active) => (
      <Shapes size={19} color={color} strokeWidth={active ? 2.4 : 1.9} />
    ),
  },
  budgets: {
    label: 'Budgets',
    renderIcon: (color, active) => (
      <Target size={19} color={color} strokeWidth={active ? 2.4 : 1.9} />
    ),
  },
  more: {
    label: 'More',
    renderIcon: (color, active) => (
      <WalletCards size={19} color={color} strokeWidth={active ? 2.4 : 1.9} />
    ),
  },
};

export const CentsationalTabBar = React.memo(function CentsationalTabBar({
  state,
  emitter,
  navigateToTab,
}: CentsationalTabBarProps) {
  const insets = useSafeAreaInsets();
  const { openQuickAdd } = useQuickAdd();
  const { colors } = useAppTheme();
  const styles = useThemedStyles(createStyles);

  const routes = state.routes;
  const splitIndex = Math.ceil(routes.length / 2);
  const leftRoutes = routes.slice(0, splitIndex);
  const rightRoutes = routes.slice(splitIndex);

  const renderTab = (route: (typeof routes)[number], index: number) => {
    const isFocused = state.index === index;
    const config = TAB_CONFIG[route.name] ?? {
      label: route.name,
      renderIcon: (c: string) => <Home size={19} color={c} />,
    };

    const onPress = () => {
      const event = emitter.emit({
        type: 'tabPress',
        target: route.key,
        canPreventDefault: true,
      });

      if (!isFocused && !event.defaultPrevented) {
        navigateToTab(route.key);
      }
    };

    return (
      <TactilePressable
        key={route.key}
        haptic="selection"
        scaleTo={0.95}
        onPress={onPress}
        accessibilityRole="button"
        accessibilityState={isFocused ? { selected: true } : {}}
        accessibilityLabel={config.label}
        style={styles.tabItem}>
        <View style={[styles.tabPill, isFocused && styles.tabPillActive]}>
          {config.renderIcon(isFocused ? colors.invertedText : colors.textMuted, isFocused)}
        </View>
        <Text style={[styles.tabLabel, isFocused && styles.tabLabelActive]} numberOfLines={1}>
          {config.label}
        </Text>
      </TactilePressable>
    );
  };

  return (
    <View
      style={[
        styles.barOuter,
        { paddingBottom: Math.max(insets.bottom, spacing.sm) },
      ]}>
      <View style={styles.barInner}>
        {leftRoutes.map((route, i) => renderTab(route, i))}

        {/* Center + Quick Add */}
        <TactilePressable
          haptic="medium"
          scaleTo={0.92}
          onPress={() => openQuickAdd()}
          accessibilityRole="button"
          accessibilityLabel="Quick add transaction"
          style={styles.addBtnWrap}>
          <View style={styles.addBtn}>
            <Plus size={24} color={colors.invertedText} strokeWidth={2.8} />
          </View>
        </TactilePressable>

        {rightRoutes.map((route, i) => renderTab(route, i + splitIndex))}
      </View>
    </View>
  );
});

const createStyles = (colors: AppColors) =>
  StyleSheet.create({
    barOuter: {
      backgroundColor: colors.canvas,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: spacing.sm,
      paddingHorizontal: spacing.xs,
    },
    barInner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: 56,
    },
    tabItem: {
      flex: 1,
      minWidth: 44,
      minHeight: 48,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
    },
    tabPill: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: radius.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tabPillActive: {
      backgroundColor: colors.invertedBg,
    },
    tabLabel: {
      fontFamily: fontFamily.medium,
      fontSize: 10,
      color: colors.textMuted,
    },
    tabLabelActive: {
      fontFamily: fontFamily.bold,
      color: colors.text,
    },
    addBtnWrap: {
      minWidth: 48,
      minHeight: 48,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 2,
      marginTop: -10,
    },
    addBtn: {
      width: 48,
      height: 48,
      borderRadius: radius.pill,
      backgroundColor: colors.invertedBg,
      borderWidth: 2,
      borderColor: colors.black,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
