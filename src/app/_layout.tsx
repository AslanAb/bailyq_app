import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import * as SystemUI from 'expo-system-ui';
import { StatusBar } from 'expo-status-bar';
import { type ReactNode, useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider, useResizeMode } from 'react-native-keyboard-controller';
import { Appearance, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { GluestackUIProvider } from '@/components/ui/gluestack-ui-provider';
import '@/global.css';
import { appToastConfig } from '@/src/components/app-toast-config';
import { AppLaunchProvider } from '@/src/providers/app-launch-provider';
import { AppUpdateProvider } from '@/src/providers/app-update-provider';
import { QueryProvider } from '@/src/providers/query-provider';
import { SessionProvider } from '@/src/providers/session-provider';
import { ZhanekoColors } from '@/src/theme/colors';
import { ZhanekoNavigationTheme } from '@/src/theme/navigation';

function KeyboardRoot({ children }: { children: ReactNode }) {
  useResizeMode();

  return (
    <KeyboardProvider statusBarTranslucent navigationBarTranslucent>
      {children}
    </KeyboardProvider>
  );
}

export default function RootLayout() {
  useEffect(() => {
    Appearance.setColorScheme('dark');
    void SystemUI.setBackgroundColorAsync(ZhanekoColors.background);
  }, []);

  const content = (
    <ThemeProvider value={ZhanekoNavigationTheme}>
      <GluestackUIProvider mode="dark">
        <BottomSheetModalProvider>
          <QueryProvider>
            <AppUpdateProvider>
              <SessionProvider>
                <AppLaunchProvider>
                  <Stack
                    screenOptions={{
                      headerShown: false,
                      contentStyle: { backgroundColor: ZhanekoColors.background },
                    }}
                  />
                </AppLaunchProvider>
              </SessionProvider>
            </AppUpdateProvider>
          </QueryProvider>
          <Toast config={appToastConfig} topOffset={56} />
        </BottomSheetModalProvider>
      </GluestackUIProvider>
    </ThemeProvider>
  );

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: ZhanekoColors.background }}>
      <SafeAreaProvider>
        <StatusBar style="light" backgroundColor={ZhanekoColors.background} />
        <KeyboardRoot>
          {Platform.OS === 'web' ? (
            <View style={{ flex: 1, alignItems: 'center', backgroundColor: ZhanekoColors.background }}>
              <View style={{ flex: 1, width: '100%', maxWidth: 480, backgroundColor: ZhanekoColors.background }}>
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
