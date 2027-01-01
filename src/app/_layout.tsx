import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  Poppins_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/poppins';
import { DarkTheme, ThemeProvider } from 'expo-router/react-navigation';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AnimatedSplashScreen } from '@/components/AnimatedSplashScreen';
import { AppErrorBoundary } from '@/components/error-boundary';
import { FriendlyErrorProvider } from '@/components/friendly-error';
import { QuickAddProvider } from '@/components/quick-add-sheet';
import { AppStoreProvider } from '@/store/app-store';
import { colors } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

const CentsationalDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.black,
    card: colors.card,
    text: colors.text,
    border: colors.border,
    primary: colors.text,
  },
};

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    Poppins_800ExtraBold,
  });
  const [splashDone, setSplashDone] = useState(false);

  const isAppReady = fontsLoaded || Boolean(fontError);

  useEffect(() => {
    if (isAppReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [isAppReady]);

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
          <ThemeProvider value={CentsationalDarkTheme}>
            <StatusBar style="light" />
            <FriendlyErrorProvider>
              <AppStoreProvider>
                <QuickAddProvider>
                  <Stack
                    screenOptions={{
                      headerShown: false,
                      contentStyle: { backgroundColor: colors.black },
                    }}>
                    <Stack.Screen name="(tabs)" />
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
              </AppStoreProvider>
            </FriendlyErrorProvider>
          </ThemeProvider>
        </AppErrorBoundary>

        {!splashDone && (
          <AnimatedSplashScreen
            isAppReady={isAppReady}
            onAnimationComplete={handleSplashComplete}
          />
        )}
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}
