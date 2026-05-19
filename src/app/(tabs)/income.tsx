import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Alert, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Box } from '@/components/ui/box';
import { Heading } from '@/components/ui/heading';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { useIncomeOverviewQuery } from '@/src/features/income/income.queries';
import { formatCurrency } from '@/src/lib/formatters';

function isNoDataError(error: Error) {
  const message = error.message.toLowerCase();

  return (
    message.includes('0 rows') ||
    message.includes('no rows') ||
    message.includes('json object requested') ||
    message.includes('multiple (or no) rows returned')
  );
}

function formatIncomeDate(value: string | null) {
  if (!value) {
    return 'Дата не указана';
  }

  const parsedDate = new Date(value);

  if (Number.isNaN(parsedDate.getTime())) {
    return 'Дата не указана';
  }

  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(parsedDate);
}

function getSalaryReceiptText(
  salaryLastReceivedDate: string | null | undefined,
  salaryPayoutDayFrom: number | null | undefined,
  salaryPayoutDayTo: number | null | undefined
) {
  if (salaryLastReceivedDate) {
    return `Последняя зарплата пришла ${formatIncomeDate(salaryLastReceivedDate)}`;
  }

  const payoutDayFrom = salaryPayoutDayFrom ?? 1;
  const payoutDayTo = salaryPayoutDayTo ?? 10;

  return `Придет с ${payoutDayFrom} по ${payoutDayTo} число`;
}

export default function IncomeScreen() {
  const { data, error, isLoading, isRefetching } = useIncomeOverviewQuery();

  useEffect(() => {
    if (error && !isNoDataError(error)) {
      Alert.alert('Ошибка', error.message);
    }
  }, [error]);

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
          <VStack space="xs">
            <Box className="flex-row items-center justify-between">
              <Heading size="2xl" className="text-typography-900">
                Доходы
              </Heading>
              <Pressable
                onPress={() => router.push('/income-settings')}
                className="h-10 w-10 items-center justify-center rounded-full bg-background-100"
              >
                <Feather name="settings" size={18} color="#111827" />
              </Pressable>
            </Box>
            <Text className="text-sm text-typography-500">
              {isLoading
                ? 'Загружаем доходы...'
                : isRefetching
                  ? 'Обновляем доходы в фоне...'
                  : 'Здесь собраны зарплата и дополнительные поступления.'}
            </Text>
          </VStack>

          <Box className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-5">
            <VStack space="sm">
              <Text className="text-sm text-typography-500">Зарплата</Text>
              <Heading size="2xl" className="text-typography-900">
                {data?.salaryAmount == null ? 'Не указана' : formatCurrency(data.salaryAmount)}
              </Heading>
              <Text className="text-sm text-typography-500">
                {getSalaryReceiptText(
                  data?.salaryLastReceivedDate,
                  data?.salaryPayoutDayFrom,
                  data?.salaryPayoutDayTo
                )}
              </Text>
            </VStack>
          </Box>

          <VStack space="md">
            <Heading size="lg" className="text-typography-900">
              Доп доходы
            </Heading>

            {data?.additionalIncomes?.length ? (
              data.additionalIncomes.map((item) => (
                <Box
                  key={item.id}
                  className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-4"
                >
                  <VStack space="xs">
                    <Text className="text-base text-typography-900">{item.title}</Text>
                    <Heading size="lg" className="text-typography-900">
                      {formatCurrency(item.amount)}
                    </Heading>
                    <Text className="text-sm text-typography-500">
                      Дата получения: {formatIncomeDate(item.receivedDate)}
                    </Text>
                  </VStack>
                </Box>
              ))
            ) : (
              <Box className="rounded-2xl border border-dashed border-outline-300 bg-background-50 px-5 py-5">
                <Text className="text-sm text-typography-500">
                  Дополнительных доходов пока нет.
                </Text>
              </Box>
            )}
          </VStack>
        </VStack>
      </ScrollView>
    </SafeAreaView>
  );
}
