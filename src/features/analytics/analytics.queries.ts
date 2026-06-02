import { useQuery } from '@tanstack/react-query';

import {
  getPeriodAnalytics,
  getPeriodsComparison,
  listReportingPeriods,
} from '@/src/features/analytics/analytics.repository';

export const analyticsQueryKeys = {
  comparison: ['analytics-comparison'] as const,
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
    enabled: !!periodId,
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
