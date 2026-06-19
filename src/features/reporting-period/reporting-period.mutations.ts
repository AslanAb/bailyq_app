import { useMutation, useQueryClient } from '@tanstack/react-query';

import { analyticsQueryKeys } from '@/src/features/analytics/analytics.queries';
import { expensesQueryKeys } from '@/src/features/expenses/expenses.queries';
import { HomeDashboard } from '@/src/features/home/home.types';
import { homeQueryKeys } from '@/src/features/home/home.queries';
import { incomeQueryKeys } from '@/src/features/income/income.queries';
import {
  deleteActiveReportingPeriod,
  startReportingPeriod,
  updateActiveReportingPeriodStartDate,
} from '@/src/features/reporting-period/reporting-period.repository';
import { ReportingPeriod } from '@/src/features/reporting-period/reporting-period.types';
import { scheduleDailyQuoteRefreshAfterFinancialChange } from '@/src/features/daily-quote/daily-quote.invalidation';
import {
  setAnalyticsInvalidateScope,
  setExpensesInvalidateScope,
  setIncomeInvalidateScope,
} from '@/src/lib/mutation-invalidate-scope';
import { reportingPeriodQueryKeys } from '@/src/features/reporting-period/reporting-period.queries';
import {
  StartReportingPeriodInput,
  UpdateActiveReportingPeriodStartDateInput,
} from '@/src/features/reporting-period/reporting-period.types';
import { transactionsQueryKeys } from '@/src/features/transactions/transactions.queries';

async function invalidateReportingPeriodDependentQueries(queryClient: ReturnType<typeof useQueryClient>) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: reportingPeriodQueryKeys.active }),
    queryClient.invalidateQueries({ queryKey: homeQueryKeys.dashboard }),
    queryClient.invalidateQueries({ queryKey: expensesQueryKeys.overviewRoot }),
    queryClient.invalidateQueries({ queryKey: incomeQueryKeys.overviewRoot }),
    queryClient.invalidateQueries({ queryKey: transactionsQueryKeys.overview }),
    queryClient.invalidateQueries({ queryKey: analyticsQueryKeys.periods }),
    queryClient.invalidateQueries({ queryKey: analyticsQueryKeys.comparison }),
    queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] === 'analytics-period' }),
  ]);

  scheduleDailyQuoteRefreshAfterFinancialChange(queryClient);
}

export function useStartReportingPeriodMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: StartReportingPeriodInput) => startReportingPeriod(input),
    onSuccess: async (newPeriod) => {
      queryClient.setQueryData<HomeDashboard>(homeQueryKeys.dashboard, (current) => {
        if (!current) {
          return current;
        }

        return {
          ...current,
          activeReportingPeriod: newPeriod,
        };
      });

      queryClient.setQueryData(reportingPeriodQueryKeys.active, newPeriod);

      await invalidateReportingPeriodDependentQueries(queryClient);
    },
  });
}

export function useUpdateActiveReportingPeriodStartDateMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateActiveReportingPeriodStartDateInput) =>
      updateActiveReportingPeriodStartDate(input),
    onSuccess: async (updatedPeriod) => {
      queryClient.setQueryData<HomeDashboard>(homeQueryKeys.dashboard, (current) => {
        if (!current) {
          return current;
        }

        return {
          ...current,
          activeReportingPeriod: updatedPeriod,
        };
      });

      queryClient.setQueryData(reportingPeriodQueryKeys.active, updatedPeriod);

      await invalidateReportingPeriodDependentQueries(queryClient);
    },
  });
}

export function useDeleteActiveReportingPeriodMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => deleteActiveReportingPeriod(),
    onSuccess: async (reactivatedPeriod) => {
      queryClient.setQueryData<ReportingPeriod | null>(
        reportingPeriodQueryKeys.active,
        reactivatedPeriod
      );

      queryClient.setQueryData<HomeDashboard>(homeQueryKeys.dashboard, (current) => {
        if (!current) {
          return current;
        }

        return {
          ...current,
          activeReportingPeriod: reactivatedPeriod,
          hasActivePeriod: !!reactivatedPeriod,
        };
      });

      const periodId = reactivatedPeriod?.id ?? null;
      setExpensesInvalidateScope(periodId);
      setIncomeInvalidateScope(periodId);
      setAnalyticsInvalidateScope(periodId);

      await invalidateReportingPeriodDependentQueries(queryClient);
    },
  });
}
