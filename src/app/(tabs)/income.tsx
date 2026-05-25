import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { useIncomeOverviewQuery } from '@/src/features/income/income.queries';
import { formatReportingPeriodStartLabel } from '@/src/features/reporting-period/reporting-period.repository';
import { useActiveReportingPeriodQuery } from '@/src/features/reporting-period/reporting-period.queries';
import { formatCurrency } from '@/src/lib/formatters';

const INCOME_PAGE_SIZE = 5;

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

export default function IncomeScreen() {
  const { data, error, isLoading, isRefetching } = useIncomeOverviewQuery();
  const { data: activePeriod } = useActiveReportingPeriodQuery();
  const [currentPage, setCurrentPage] = useState(0);
  const incomes = data?.incomes ?? [];
  const totalPages = Math.max(1, Math.ceil(incomes.length / INCOME_PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages - 1);
  const visibleIncomes = incomes.slice(
    safePage * INCOME_PAGE_SIZE,
    safePage * INCOME_PAGE_SIZE + INCOME_PAGE_SIZE
  );
  const showPagination = incomes.length > INCOME_PAGE_SIZE;

  useEffect(() => {
    if (currentPage > totalPages - 1) {
      setCurrentPage(totalPages - 1);
    }
  }, [currentPage, totalPages]);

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
                  : activePeriod
                    ? `Поступления текущего ОП «${activePeriod.title}». Новый доход — на странице «Транзакции».`
                    : 'Начните отчётный период — здесь появятся доходы текущего ОП.'}
            </Text>
            {activePeriod ? (
              <Text className="text-sm text-typography-500">
                С {formatReportingPeriodStartLabel(activePeriod.startDate)}
              </Text>
            ) : null}
          </VStack>

          <VStack space="md">
            <Heading size="lg" className="text-typography-900">
              Поступления
            </Heading>

            {incomes.length ? (
              <>
                {visibleIncomes.map((item) => (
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
                ))}

                {showPagination ? (
                  <Box className="flex-row items-center justify-between gap-3">
                    <Button
                      size="md"
                      variant="outline"
                      action="secondary"
                      className="flex-1"
                      onPress={() => setCurrentPage((page) => Math.max(0, page - 1))}
                      disabled={safePage === 0}
                    >
                      <ButtonText>Назад</ButtonText>
                    </Button>

                    <Text className="text-sm text-typography-500">
                      {safePage + 1} / {totalPages}
                    </Text>

                    <Button
                      size="md"
                      variant="outline"
                      action="secondary"
                      className="flex-1"
                      onPress={() =>
                        setCurrentPage((page) => Math.min(totalPages - 1, page + 1))
                      }
                      disabled={safePage >= totalPages - 1}
                    >
                      <ButtonText>Вперёд</ButtonText>
                    </Button>
                  </Box>
                ) : null}
              </>
            ) : (
              <Box className="rounded-2xl border border-dashed border-outline-300 bg-background-50 px-5 py-5">
                <Text className="text-sm text-typography-500">
                  {activePeriod
                    ? 'Доходов в текущем отчётном периоде пока нет. Добавьте доход на странице «Транзакции».'
                    : 'Отчётный период не начат. После его старта здесь будут доходы только текущего ОП.'}
                </Text>
              </Box>
            )}
          </VStack>
        </VStack>
      </ScrollView>
    </SafeAreaView>
  );
}
