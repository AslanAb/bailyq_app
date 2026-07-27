import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import * as SystemUI from 'expo-system-ui';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider, useResizeMode } from 'react-native-keyboard-controller';
import { Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { GluestackUIProvider } from '@/components/ui/gluestack-ui-provider';
import { buildAccentPrimaryVars } from '@/components/ui/gluestack-ui-provider/config';
import '@/global.css';
import { getAppToastConfig } from '@/src/components/app-toast-config';
import { AppLaunchProvider } from '@/src/providers/app-launch-provider';
import { AppUpdateProvider } from '@/src/providers/app-update-provider';
import { QueryProvider } from '@/src/providers/query-provider';
import { SessionProvider } from '@/src/providers/session-provider';
import { ThemeProvider as AppThemeProvider, useAppTheme } from '@/src/providers/theme-provider';
import { setupDefaultAppFonts } from '@/src/theme/typography';

function NativeKeyboardRoot({ children }: { children: ReactNode }) {
  useResizeMode();

  return (
    <KeyboardProvider statusBarTranslucent navigationBarTranslucent>
      {children}
    </KeyboardProvider>
  );
}

function KeyboardRoot({ children }: { children: ReactNode }) {
  if (Platform.OS === 'web') {
    return <>{children}</>;
  }

  return <NativeKeyboardRoot>{children}</NativeKeyboardRoot>;
}

function RootLayoutInner() {
  const { accentId, colorScheme, colors, isReady, navigationTheme, themeId } = useAppTheme();

  useEffect(() => {
    if (!isReady) {
      return;
    }

    void SystemUI.setBackgroundColorAsync(colors.background);
  }, [colors.background, isReady]);

  const accentPrimaryStyle = buildAccentPrimaryVars(accentId, colorScheme);

  const content = (
    <ThemeProvider value={navigationTheme}>
      <GluestackUIProvider mode={colorScheme} style={accentPrimaryStyle}>
        <BottomSheetModalProvider>
          <QueryProvider>
            <AppUpdateProvider>
              <SessionProvider>
                <AppLaunchProvider>
                  <Stack
                    screenOptions={{
                      headerShown: false,
                      contentStyle: { backgroundColor: colors.background },
                    }}
                  />
                </AppLaunchProvider>
              </SessionProvider>
            </AppUpdateProvider>
          </QueryProvider>
          <Toast key={`${themeId}-${accentId}`} config={getAppToastConfig()} topOffset={56} />
        </BottomSheetModalProvider>
      </GluestackUIProvider>
    </ThemeProvider>
  );

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <SafeAreaProvider>
        <StatusBar
          style={colorScheme === 'dark' ? 'light' : 'dark'}
          backgroundColor={colors.background}
        />
        <KeyboardRoot>
          {Platform.OS === 'web' ? (
            <View style={{ flex: 1, alignItems: 'center', backgroundColor: colors.background, minHeight: '100dvh' }}>
              <View
                style={{
                  flex: 1,
                  width: '100%',
                  maxWidth: 480,
                  position: 'relative',
                  minHeight: '100dvh',
                  backgroundColor: colors.background,
                }}
              >
                {content}
              </View>
            </View>
          ) : (
            content
          )}
        </KeyboardRoot>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    if (fontsLoaded) {
      setupDefaultAppFonts();
    }
  }, [fontsLoaded]);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <AppThemeProvider>
      <RootLayoutInner />
    </AppThemeProvider>
  );
}
