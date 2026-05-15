import { Tabs, useRouter } from 'expo-router';
import { useEffect } from 'react';

import { AuthLoadingScreen } from '@/src/components/auth-loading-screen';
import { useSession } from '@/src/providers/session-provider';
import Fontisto from '@expo/vector-icons/Fontisto';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
export default function TabsLayout() {
  const { isLoading, session } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !session) {
      router.replace('/');
    }
  }, [isLoading, router, session]);

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (!session) {
    return <AuthLoadingScreen />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#2563eb',
        tabBarInactiveTintColor: '#6b7280',
        tabBarStyle: {
          height: 64,
          paddingTop: 8,
          paddingBottom: 8,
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
    </Tabs>
  );
}
