import { useQuery } from '@tanstack/react-query';

import { getIncomeOverview } from '@/src/features/income/income.repository';
import { IncomeOverview } from '@/src/features/income/income.types';

export const incomeQueryKeys = {
  overview: ['income-overview'] as const,
};

export function useIncomeOverviewQuery() {
  return useQuery<IncomeOverview>({
    queryKey: incomeQueryKeys.overview,
    queryFn: getIncomeOverview,
    staleTime: 1000 * 60 * 2,
  });
}
