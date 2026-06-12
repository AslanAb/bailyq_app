import { useQuery } from '@tanstack/react-query';

import {
  getExpensePeriodComparison,
  getPeriodAnalytics,
  getPeriodsComparison,
  listReportingPeriods,
} from '@/src/features/analytics/analytics.repository';
import { ExpensePeriodComparisonResult } from '@/src/features/analytics/analytics.types';
import { isValidPeriodId } from '@/src/lib/period-id';

export const analyticsQueryKeys = {
  comparison: ['analytics-comparison'] as const,
  expensePeriodComparison: (basePeriodId: string, comparePeriodId: string) =>
    ['analytics-expense-period-comparison', basePeriodId, comparePeriodId] as const,
  period: (periodId: string) => ['analytics-period', periodId] as const,
  periods: ['analytics-periods'] as const,
};

export function useReportingPeriodsQuery() {
  return useQuery({
    queryKey: analyticsQueryKeys.periods,
    queryFn: () => listReportingPeriods(24),
    staleTime: 1000 * 60 * 2,
  });
}

export function usePeriodAnalyticsQuery(periodId: string | null) {
  return useQuery({
    queryKey: analyticsQueryKeys.period(periodId ?? 'none'),
    queryFn: () => getPeriodAnalytics(periodId!),
    enabled: isValidPeriodId(periodId),
    staleTime: 1000 * 60 * 2,
  });
}

export function usePeriodsComparisonQuery() {
  return useQuery({
    queryKey: analyticsQueryKeys.comparison,
    queryFn: () => getPeriodsComparison(12),
    staleTime: 1000 * 60 * 2,
  });
}

export function useExpensePeriodComparisonQuery(
  basePeriodId: string | null,
  comparePeriodId: string | null
) {
  const canCompare =
    isValidPeriodId(basePeriodId) &&
    isValidPeriodId(comparePeriodId) &&
    basePeriodId !== comparePeriodId;

  return useQuery<ExpensePeriodComparisonResult>({
    queryKey: analyticsQueryKeys.expensePeriodComparison(
      basePeriodId ?? 'none',
      comparePeriodId ?? 'none'
    ),
    queryFn: () => getExpensePeriodComparison(basePeriodId!, comparePeriodId!),
    enabled: canCompare,
    staleTime: 1000 * 60 * 2,
  });
}
