import { useEffect, useMemo, useState } from 'react';
import { Alert, RefreshControl, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Box } from '@/components/ui/box';
import { Heading } from '@/components/ui/heading';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import {
  ExpenseDonutChart,
  ExpensePeriodComparisonChart,
  CumulativeBalanceChart,
  DailyExpensesChart,
  ObligationsChart,
} from '@/src/features/analytics/components/analytics-charts';
import { PeriodSelector } from '@/src/features/analytics/components/analytics-ui';
import { PeriodMovementSection } from '@/src/features/analytics/components/period-movement-section';
import {
  useExpensePeriodComparisonQuery,
  usePeriodAnalyticsQuery,
  useReportingPeriodsQuery,
} from '@/src/features/analytics/analytics.queries';
import { formatReportingPeriodStartLabel } from '@/src/features/reporting-period/reporting-period.repository';
import { useScreenRefresh } from '@/src/hooks/use-screen-refresh';
import { setAnalyticsInvalidateScope } from '@/src/lib/mutation-invalidate-scope';
import { isValidPeriodId } from '@/src/lib/period-id';
import { ZhanekoColors } from '@/src/theme/colors';
import { SCREEN_HORIZONTAL_PADDING } from '@/src/theme/layout';

function AnalyticsSkeleton() {
  return (
    <VStack space="md">
      <Box className="h-72 rounded-3xl bg-background-100" />
      <Box className="h-72 rounded-3xl bg-background-100" />
      <Box className="h-48 rounded-3xl bg-background-100" />
    </VStack>
  );
}

export default function AnalyticsScreen() {
  const {
    data: periods,
    error: periodsError,
    isLoading: isPeriodsLoading,
    refetch: refetchPeriods,
  } = useReportingPeriodsQuery();
  const [selectedPeriodId, setSelectedPeriodId] = useState<string | null>(null);
  const [comparisonBasePeriodId, setComparisonBasePeriodId] = useState<string | null>(null);
  const [comparisonComparePeriodId, setComparisonComparePeriodId] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedPeriodId && periods?.length) {
      setSelectedPeriodId(periods[0].id);
    }
  }, [periods, selectedPeriodId]);

  useEffect(() => {
    setAnalyticsInvalidateScope(selectedPeriodId);
  }, [selectedPeriodId]);

  useEffect(() => {
    if (!periods?.length || !selectedPeriodId) {
      return;
    }

    const selectedIndex = periods.findIndex((item) => item.id === selectedPeriodId);

    setComparisonComparePeriodId((current) => current ?? selectedPeriodId);
    setComparisonBasePeriodId((current) => current ?? periods[selectedIndex + 1]?.id ?? null);
  }, [periods, selectedPeriodId]);

  const {
    data: analytics,
    error: analyticsError,
    isLoading: isAnalyticsLoading,
    refetch: refetchAnalytics,
  } = usePeriodAnalyticsQuery(selectedPeriodId);
  const {
    data: expensePeriodComparison,
    error: expenseComparisonError,
    isLoading: isExpenseComparisonLoading,
    refetch: refetchExpenseComparison,
  } = useExpensePeriodComparisonQuery(comparisonBasePeriodId, comparisonComparePeriodId);

  const selectedPeriod = useMemo(
    () => periods?.find((item) => item.id === selectedPeriodId) ?? null,
    [periods, selectedPeriodId]
  );

  const canCompareExpensePeriods =
    isValidPeriodId(comparisonBasePeriodId) &&
    isValidPeriodId(comparisonComparePeriodId) &&
    comparisonBasePeriodId !== comparisonComparePeriodId;

  const { isRefreshing, onRefresh } = useScreenRefresh(async () => {
    const tasks: Promise<unknown>[] = [refetchPeriods()];

    if (isValidPeriodId(selectedPeriodId)) {
      tasks.push(refetchAnalytics());
    }

    if (canCompareExpensePeriods) {
      tasks.push(refetchExpenseComparison());
    }

    await Promise.all(tasks);
  });

  useEffect(() => {
    const error = periodsError ?? analyticsError ?? expenseComparisonError;

    if (error) {
      Alert.alert('Ошибка', error.message);
    }
  }, [analyticsError, expenseComparisonError, periodsError]);

  const isLoading = isPeriodsLoading || (selectedPeriodId && isAnalyticsLoading);

  return (
    <SafeAreaView className="flex-1 bg-background-0">
      <ScrollView
        className="flex-1"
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
            <Heading size="2xl" className="text-typography-900">
              Аналитика
            </Heading>
            {selectedPeriod ? (
              <Text className="text-sm text-typography-500">
                {selectedPeriod.status === 'active' ? 'Текущий отчётный период' : selectedPeriod.title}
                {' · '}с {formatReportingPeriodStartLabel(selectedPeriod.startDate)}
                {selectedPeriod.endDate
                  ? ` по ${formatReportingPeriodStartLabel(selectedPeriod.endDate)}`
                  : ''}
              </Text>
            ) : (
              <Text className="text-sm text-typography-500">
                Анализ доходов и расходов по отчётным периодам
              </Text>
            )}
          </VStack>

          {periods?.length ? (
            <PeriodSelector
              periods={periods}
              selectedPeriodId={selectedPeriodId}
              onSelect={setSelectedPeriodId}
            />
          ) : null}

          {isLoading ? (
            <AnalyticsSkeleton />
          ) : !periods?.length ? (
            <Box className="rounded-3xl border border-dashed border-outline-300 bg-background-50 px-5 py-6">
              <Text className="text-center text-sm text-typography-500">
                Отчётных периодов пока нет. Начните первый период на главной странице, чтобы
                появилась аналитика.
              </Text>
            </Box>
          ) : analytics ? (
            <VStack space="lg">
              <PeriodMovementSection analytics={analytics} />
              <ExpenseDonutChart
                items={analytics.expenseDonutBreakdown ?? []}
                totalExpenses={analytics.dashboard.totalExpenses ?? 0}
              />
              <ExpensePeriodComparisonChart
                periods={periods ?? []}
                basePeriodId={comparisonBasePeriodId}
                comparePeriodId={comparisonComparePeriodId}
                onBasePeriodSelect={setComparisonBasePeriodId}
                onComparePeriodSelect={setComparisonComparePeriodId}
                items={expensePeriodComparison?.items}
                basePeriodTitle={expensePeriodComparison?.basePeriodTitle}
                comparePeriodTitle={expensePeriodComparison?.comparePeriodTitle}
                isLoading={isExpenseComparisonLoading}
              />
              <DailyExpensesChart
                series={analytics.dailySeries}
                piggyBankDepositsTotal={analytics.dashboard.piggyBankDepositsTotal}
                piggyBankWithdrawalsTotal={analytics.dashboard.piggyBankWithdrawalsTotal}
                savingsGoalsDepositsTotal={analytics.dashboard.savingsGoalsDepositsTotal}
                savingsGoalsWithdrawalsTotal={analytics.dashboard.savingsGoalsWithdrawalsTotal}
              />
              <CumulativeBalanceChart series={analytics.cumulativeSeries} />
              <ObligationsChart obligations={analytics.obligations} />
            </VStack>
          ) : (
            <Box className="rounded-3xl border border-dashed border-outline-300 bg-background-50 px-5 py-6">
              <Text className="text-center text-sm text-typography-500">
                Не удалось загрузить аналитику для выбранного периода.
              </Text>
            </Box>
          )}
        </VStack>
      </ScrollView>
    </SafeAreaView>
  );
}
