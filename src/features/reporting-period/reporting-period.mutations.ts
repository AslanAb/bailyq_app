import { useMutation, useQueryClient } from '@tanstack/react-query';

import { expensesQueryKeys } from '@/src/features/expenses/expenses.queries';
import { HomeDashboard } from '@/src/features/home/home.types';
import { homeQueryKeys } from '@/src/features/home/home.queries';
import { incomeQueryKeys } from '@/src/features/income/income.queries';
import { startReportingPeriod } from '@/src/features/reporting-period/reporting-period.repository';
import { reportingPeriodQueryKeys } from '@/src/features/reporting-period/reporting-period.queries';
import { StartReportingPeriodInput } from '@/src/features/reporting-period/reporting-period.types';
import { transactionsQueryKeys } from '@/src/features/transactions/transactions.queries';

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

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: reportingPeriodQueryKeys.active }),
        queryClient.invalidateQueries({ queryKey: homeQueryKeys.dashboard }),
        queryClient.invalidateQueries({ queryKey: expensesQueryKeys.overview }),
        queryClient.invalidateQueries({ queryKey: incomeQueryKeys.overview }),
        queryClient.invalidateQueries({ queryKey: transactionsQueryKeys.overview }),
      ]);
    },
  });
}
