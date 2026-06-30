import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import {
  TransactionEditSheet,
  type TransactionEditSheetRef,
} from '@/src/components/transaction-edit-sheet';
import { KeyboardAwareScreen } from '@/src/components/keyboard-aware-screen';
import { useReportingPeriodsQuery } from '@/src/features/analytics/analytics.queries';
import { PeriodSelector } from '@/src/features/analytics/components/analytics-ui';
import { useIncomeOverviewQuery } from '@/src/features/income/income.queries';
import { useActiveReportingPeriodQuery } from '@/src/features/reporting-period/reporting-period.queries';
import { formatReportingPeriodStartLabel } from '@/src/features/reporting-period/reporting-period.repository';
import { useScreenRefresh } from '@/src/hooks/use-screen-refresh';
import { formatCurrency } from '@/src/lib/formatters';
import { setIncomeInvalidateScope } from '@/src/lib/mutation-invalidate-scope';
import { ZhanekoColors } from '@/src/theme/colors';
import { SCREEN_HORIZONTAL_PADDING } from '@/src/theme/layout';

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

function IncomeCardSkeleton() {
  return (
    <Box className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-4">
      <VStack space="sm">
        <Box className="h-5 w-32 rounded-full bg-background-100" />
        <Box className="h-7 w-24 rounded-full bg-background-100" />
        <Box className="h-4 w-40 rounded-full bg-background-100" />
      </VStack>
    </Box>
  );
}

function PeriodStartSkeleton() {
  return <Box className="h-4 w-36 rounded-full bg-background-100" />;
}

export default function IncomeScreen() {
  const {
    data: periods,
    error: periodsError,
    isLoading: isPeriodsLoading,
    refetch: refetchPeriods,
  } = useReportingPeriodsQuery();
  const [selectedIncomePeriodId, setSelectedIncomePeriodId] = useState<string | null>(null);
  const { data, error, isLoading, refetch } = useIncomeOverviewQuery(
    selectedIncomePeriodId ?? undefined
  );
  const { data: activePeriod, refetch: refetchActivePeriod } = useActiveReportingPeriodQuery();

  useEffect(() => {
    setIncomeInvalidateScope(selectedIncomePeriodId);
  }, [selectedIncomePeriodId]);

  const editSheetRef = useRef<TransactionEditSheetRef>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const { isRefreshing, onRefresh } = useScreenRefresh(async () => {
    await Promise.all([refetch(), refetchActivePeriod(), refetchPeriods()]);
  });
  const incomes = data?.incomes ?? [];
  const totalPages = Math.max(1, Math.ceil(incomes.length / INCOME_PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages - 1);
  const visibleIncomes = incomes.slice(
    safePage * INCOME_PAGE_SIZE,
    safePage * INCOME_PAGE_SIZE + INCOME_PAGE_SIZE
  );
  const showPagination = incomes.length > INCOME_PAGE_SIZE;
  const selectedIncomePeriod = useMemo(
    () => periods?.find((item) => item.id === selectedIncomePeriodId) ?? null,
    [periods, selectedIncomePeriodId]
  );
  const isIncomesSectionLoading = isLoading || isPeriodsLoading;

  useEffect(() => {
    if (!periods?.length || selectedIncomePeriodId) {
      return;
    }

    const active = periods.find((item) => item.status === 'active');
    setSelectedIncomePeriodId(active?.id ?? periods[0].id);
  }, [periods, selectedIncomePeriodId]);

  useEffect(() => {
    setCurrentPage(0);
  }, [selectedIncomePeriodId]);

  useEffect(() => {
    if (currentPage > totalPages - 1) {
      setCurrentPage(totalPages - 1);
    }
  }, [currentPage, totalPages]);

  useEffect(() => {
    const queryError = error ?? periodsError;

    if (queryError && !isNoDataError(queryError)) {
      Alert.alert('Ошибка', queryError.message);
    }
  }, [error, periodsError]);

  return (
    <SafeAreaView className="flex-1 bg-background-0">
      <KeyboardAwareScreen
        contentContainerStyle={{
          paddingHorizontal: SCREEN_HORIZONTAL_PADDING,
          paddingTop: 24,
          paddingBottom: 32,
        }}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              void onRefresh();
            }}
            tintColor={ZhanekoColors.icon}
            colors={[ZhanekoColors.icon]}
            progressViewOffset={12}
          />
        }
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
                <Feather name="settings" size={18} color={ZhanekoColors.icon} />
              </Pressable>
            </Box>
            {isIncomesSectionLoading ? (
              <PeriodStartSkeleton />
            ) : !activePeriod ? (
              <Text className="text-sm text-typography-500">
                Начните отчётный период, чтобы записывать доходы.
              </Text>
            ) : null}
          </VStack>

          <VStack space="md">
            <VStack space="xs">
              <Heading size="lg" className="text-typography-900">
                Поступления
              </Heading>
              {selectedIncomePeriod ? (
                <Text className="text-sm text-typography-500">
                  {selectedIncomePeriod.status === 'active'
                    ? 'Текущий отчётный период'
                    : selectedIncomePeriod.title}
                  {' · '}с {formatReportingPeriodStartLabel(selectedIncomePeriod.startDate)}
                  {selectedIncomePeriod.endDate
                    ? ` по ${formatReportingPeriodStartLabel(selectedIncomePeriod.endDate)}`
                    : ''}
                </Text>
              ) : null}
            </VStack>

            {periods?.length ? (
              <PeriodSelector
                periods={periods}
                selectedPeriodId={selectedIncomePeriodId}
                onSelect={setSelectedIncomePeriodId}
              />
            ) : null}

            {isIncomesSectionLoading ? (
              <>
                <IncomeCardSkeleton />
                <IncomeCardSkeleton />
                <IncomeCardSkeleton />
              </>
            ) : !periods?.length ? (
              <Box className="rounded-2xl border border-dashed border-outline-300 bg-background-50 px-5 py-5">
                <Text className="text-sm text-typography-500">
                  Отчётных периодов пока нет. Начните первый период на главной странице.
                </Text>
              </Box>
            ) : incomes.length ? (
              <>
                {visibleIncomes.map((item) => (
                  <Box
                    key={item.id}
                    className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-4"
                  >
                    <Box className="flex-row items-start">
                      <VStack space="xs" className="flex-1">
                        <Text className="text-base text-typography-900">{item.title}</Text>
                        <Heading size="lg" className="text-success-600">
                          {formatCurrency(item.amount)}
                        </Heading>
                        {item.comment ? (
                          <Text className="text-sm text-typography-500">{item.comment}</Text>
                        ) : null}
                        <Text className="text-sm text-typography-500">
                          Дата получения: {formatIncomeDate(item.receivedDate)}
                        </Text>
                      </VStack>
                      <Pressable
                        onPress={() =>
                          editSheetRef.current?.open({
                            id: item.id,
                            type: 'income',
                            amount: item.amount,
                            categoryId: item.categoryId,
                            obligationId: null,
                            comment: item.comment,
                            receivedDate: item.receivedDate,
                          })
                        }
                        className="ml-2 h-10 w-10 items-center justify-center rounded-full bg-background-100"
                        accessibilityLabel="Редактировать доход"
                      >
                        <Feather name="edit-2" size={18} color={ZhanekoColors.icon} />
                      </Pressable>
                    </Box>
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
                  {selectedIncomePeriod?.status === 'active'
                    ? 'Доходов в текущем отчётном периоде пока нет. Добавьте доход на вкладке «Операция».'
                    : 'Доходов в выбранном отчётном периоде нет.'}
                </Text>
              </Box>
            )}
          </VStack>
        </VStack>
      </KeyboardAwareScreen>

      <TransactionEditSheet ref={editSheetRef} incomePeriodId={selectedIncomePeriodId} />
    </SafeAreaView>
  );
}
