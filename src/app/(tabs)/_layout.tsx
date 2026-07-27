import { Tabs, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AuthLoadingScreen } from '@/src/components/auth-loading-screen';
import { useAppLaunch } from '@/src/providers/app-launch-provider';
import { useSession } from '@/src/providers/session-provider';
import { useAppTheme } from '@/src/providers/theme-provider';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import Fontisto from '@expo/vector-icons/Fontisto';

const TAB_BAR_CONTENT_HEIGHT = 52;

export default function TabsLayout() {
  const { accentId, colors, themeId } = useAppTheme();
  const { isLaunchVisible } = useAppLaunch();
  const { isLoading, session } = useSession();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const tabBarBottomInset = Math.max(insets.bottom, Platform.OS === 'android' ? 12 : 8);

  useEffect(() => {
    if (!isLoading && !session) {
      router.replace('/');
    }
  }, [isLoading, router, session]);

  if (isLaunchVisible) {
    return null;
  }

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (!session) {
    return <AuthLoadingScreen />;
  }

  return (
    <Tabs
      key={`${themeId}-${accentId}`}
      initialRouteName="transactions"
      screenOptions={{
        headerShown: false,
        lazy: true,
        tabBarActiveTintColor: colors.tabBarActive,
        tabBarInactiveTintColor: colors.tabBarInactive,
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: TAB_BAR_CONTENT_HEIGHT + tabBarBottomInset,
          paddingTop: 6,
          paddingBottom: tabBarBottomInset,
        },
        tabBarHideOnKeyboard: true,
        tabBarItemStyle: {
          paddingTop: 2,
        },
        tabBarLabelStyle: {
          marginBottom: 2,
        },
      }}
    >
      <Tabs.Screen
        name="home"
        options={{
          title: 'Главная',
          tabBarLabel: 'Главная',
          tabBarIcon: ({ color, size }) => (
            <FontAwesome6 name="house-user" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="income"
        options={{
          title: 'Доходы',
          tabBarLabel: 'Доходы',
          tabBarIcon: ({ color, size }) => (
            <Fontisto name="wallet" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="transactions"
        options={{
          title: 'Транзакции',
          tabBarLabel: 'Транзакции',
          tabBarIcon: ({ color, size }) => (
            <FontAwesome6 name="money-bill-transfer" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="expenses"
        options={{
          title: 'Расходы',
          tabBarLabel: 'Расходы',
          tabBarIcon: ({ color, size }) => (
            <FontAwesome6 name="money-bill-trend-up" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="analytics"
        options={{
          title: 'Аналитика',
          tabBarLabel: 'Аналитика',
          tabBarIcon: ({ color, size }) => (
            <FontAwesome6 name="chart-pie" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="ai"
        options={{
          title: 'AI',
          tabBarLabel: 'AI',
          tabBarIcon: ({ color, size }) => (
            <FontAwesome6 name="robot" size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
