import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Platform, View } from 'react-native';
import Toast from 'react-native-toast-message';

import { GluestackUIProvider } from '@/components/ui/gluestack-ui-provider';
import '@/global.css';
import { AppUpdateProvider } from '@/src/providers/app-update-provider';
import { QueryProvider } from '@/src/providers/query-provider';
import { SessionProvider } from '@/src/providers/session-provider';

export default function RootLayout() {
  const content = (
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
  );

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {Platform.OS === 'web' ? (
        <View style={{ flex: 1, alignItems: 'center', backgroundColor: '#eef2f7' }}>
          <View style={{ flex: 1, width: '100%', maxWidth: 480 }}>{content}</View>
        </View>
      ) : (
        content
      )}
    </GestureHandlerRootView>
  );
}
