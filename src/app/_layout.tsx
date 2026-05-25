import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Toast from 'react-native-toast-message';

import { GluestackUIProvider } from '@/components/ui/gluestack-ui-provider';
import '@/global.css';
import { AppUpdateProvider } from '@/src/providers/app-update-provider';
import { QueryProvider } from '@/src/providers/query-provider';
import { SessionProvider } from '@/src/providers/session-provider';

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <GluestackUIProvider mode="light">
        <BottomSheetModalProvider>
          <QueryProvider>
            <AppUpdateProvider>
              <SessionProvider>
                <Stack
                  screenOptions={{
                    headerShown: false,
                  }}
                />
              </SessionProvider>
            </AppUpdateProvider>
          </QueryProvider>
          <Toast />
        </BottomSheetModalProvider>
      </GluestackUIProvider>
    </GestureHandlerRootView>
  );
}
