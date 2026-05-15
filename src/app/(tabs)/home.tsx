import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { Alert, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Box } from '@/components/ui/box';
import { Heading } from '@/components/ui/heading';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { useHomeDashboardQuery } from '@/src/features/home/home.queries';
import { formatCurrency } from '@/src/lib/formatters';
import { supabase } from '@/src/lib/supabase';
import { Image } from 'expo-image';

export default function HomeScreen() {
  const { data, error, isLoading, isRefetching } = useHomeDashboardQuery();

  const avatarUrl = useMemo(() => {
    if (!data?.avatarPath) {
      return null;
    }

    const publicUrl = supabase.storage.from('avatars').getPublicUrl(data.avatarPath).data.publicUrl;
    return `${publicUrl}?t=${data?.avatarPath}`;
  }, [data?.avatarPath]);

  useEffect(() => {
    if (error) {
      Alert.alert('Ошибка', error.message);
    }
  }, [error]);

  const stats = [
    {
      title: 'Сколько можно сегодня тратить',
      value: formatCurrency(data?.todaySpendable ?? 0),
    },
    {
      title: 'Сколько еще на балансе',
      value: formatCurrency(data?.currentBalance ?? 0),
    },
    {
      title: 'Сколько свободных денег',
      value: formatCurrency(data?.freeMoney ?? 0),
    },
    {
      title: 'Неприкосновенный остаток',
      value: formatCurrency(data?.safetyBuffer ?? 0),
    },
    {
      title: 'Обязательные платежи до зарплаты',
      value: formatCurrency(data?.mandatoryExpensesTotal ?? 0),
    },
    {
      title: 'Кредиты и рассрочки до зарплаты',
      value: formatCurrency(data?.debtObligationsTotal ?? 0),
    },
    {
      title: 'Kaspi Red до зарплаты',
      value: formatCurrency(data?.kaspiRedTotal ?? 0),
    },
  ];

  return (
    <SafeAreaView className="flex-1 bg-background-0">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingTop: 24,
          paddingBottom: 32,
        }}
        showsVerticalScrollIndicator={false}
      >
        <VStack space="lg">
          <Box className="rounded-3xl bg-primary-500 px-5 py-5">
            <Box className="flex-row items-center justify-between">
              <Box className="flex-row items-center">
                <Box className="mr-4 h-14 w-14 items-center justify-center overflow-hidden rounded-full">
                  {avatarUrl ? (
                    <Image
                      source={avatarUrl}
                      contentFit="cover"
                      contentPosition="center"
                      style={{ width: "100%", height: '100%' }}
                    />
                  ) : (
                    <Text className="text-lg font-bold text-primary-600">
                      {data?.avatarLetter ?? 'A'}
                    </Text>
                  )}
                </Box>

                <VStack space="xs">
                  <Text className="text-sm text-typography-100">Добро пожаловать</Text>
                  <Heading size="lg" className="text-typography-0">
                    {data?.nickname ?? 'Пользователь'}
                  </Heading>
                </VStack>
              </Box>

              <Box className='h-full'>
                <Pressable
                  onPress={() => router.push('../profile')}
                  className="h-10 w-10 items-center justify-center rounded-full bg-background-0/20"
                >
                  <Feather name="settings" size={20} color="#ffffff" />
                </Pressable>
              </Box>
            </Box>
          </Box>

          <Box className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-4">
            <Text className="text-sm text-typography-500">
              {isLoading
                ? 'Загружаем данные из Supabase...'
                : isRefetching
                  ? 'Обновляем кеш в фоне...'
                  : 'Данные открылись из кеша и синхронизируются автоматически.'}
            </Text>
            {!isLoading && data?.daysUntilSalary ? (
              <Text className="mt-2 text-sm text-typography-500">
                До плановой зарплаты: {data.daysUntilSalary} дн.
              </Text>
            ) : null}
          </Box>

          <VStack space="md">
            {stats.map((item) => (
              <Box
                key={item.title}
                className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-5"
              >
                <VStack space="xs">
                  <Text className="text-sm text-typography-500">{item.title}</Text>
                  <Heading size="xl" className="text-typography-900">
                    {item.value}
                  </Heading>
                </VStack>
              </Box>
            ))}
          </VStack>
        </VStack>
      </ScrollView>
    </SafeAreaView>
  );
}
