import { Stack, useRouter } from 'expo-router';
import { useEffect } from 'react';

import { AuthLoadingScreen } from '@/src/components/auth-loading-screen';
import { useAppLaunch } from '@/src/providers/app-launch-provider';
import { useSession } from '@/src/providers/session-provider';
import { useAppTheme } from '@/src/providers/theme-provider';

export default function AuthLayout() {
  const { colors, themeId } = useAppTheme();
  const { isLaunchVisible } = useAppLaunch();
  const { isLoading, session } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (session) {
      router.replace('/transactions');
    }
  }, [router, session]);

  if (isLaunchVisible) {
    return null;
  }

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (session) {
    return <AuthLoadingScreen />;
  }

  return (
    <Stack
      key={themeId}
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: colors.background, flex: 1 },
        freezeOnBlur: true,
      }}
    />
  );
}
