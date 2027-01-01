import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/poppins';
import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AnimatedSplashScreen } from '@/components/AnimatedSplashScreen';
import { AppErrorBoundary } from '@/components/error-boundary';
import { FriendlyErrorProvider } from '@/components/friendly-error';
import { QuickAddProvider } from '@/components/quick-add-sheet';
import { AppStoreProvider } from '@/store/app-store';
import { useAppTheme } from '@/theme/use-app-theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function ThemedRootContent() {
  const { isDark, colors } = useAppTheme();

  const navTheme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        background: colors.black,
        card: colors.card,
        text: colors.text,
        border: colors.border,
        primary: colors.text,
      },
    };
  }, [colors, isDark]);

  return (
    <ThemeProvider value={navTheme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <FriendlyErrorProvider>
        <QuickAddProvider>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.black },
            }}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="more"
              options={{ animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="onboarding"
              options={{ animation: 'fade', gestureEnabled: false }}
            />
            <Stack.Screen
              name="guide"
              options={{ presentation: 'modal', animation: 'fade' }}
            />
          </Stack>
        </QuickAddProvider>
      </FriendlyErrorProvider>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    Poppins_800ExtraBold,
  });
  const [fontTimedOut, setFontTimedOut] = useState(false);
  const [splashDone, setSplashDone] = useState(false);

  const isAppReady = fontsLoaded || Boolean(fontError) || fontTimedOut;

  // Safety timeout: never hang on native splash if font loading stalls
  useEffect(() => {
    if (isAppReady) return;
    const timer = setTimeout(() => {
      setFontTimedOut(true);
      SplashScreen.hideAsync().catch(() => {});
    }, 3500);
    return () => clearTimeout(timer);
  }, [isAppReady]);

  const handleSplashMounted = useCallback(() => {
    requestAnimationFrame(() => {
      SplashScreen.hideAsync().catch(() => {});
    });
  }, []);

  const handleSplashComplete = useCallback(() => {
    setSplashDone(true);
  }, []);

  if (!isAppReady) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#040507' }}>
        <AppErrorBoundary>
          <AppStoreProvider>
            <ThemedRootContent />
          </AppStoreProvider>
        </AppErrorBoundary>

        {!splashDone && (
          <AnimatedSplashScreen
            isAppReady={isAppReady}
            onMountReady={handleSplashMounted}
            onAnimationComplete={handleSplashComplete}
          />
        )}
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}
