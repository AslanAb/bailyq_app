import { useQuery } from '@tanstack/react-query';

import { getIncomeOverview, getIncomeSettings } from '@/src/features/income/income.repository';
import { IncomeOverview, IncomeSettings } from '@/src/features/income/income.types';

export const incomeQueryKeys = {
  overview: (periodId?: string) => ['income-overview', periodId ?? 'active'] as const,
  overviewRoot: ['income-overview'] as const,
  settings: ['income-settings'] as const,
};

export function useIncomeOverviewQuery(periodId?: string) {
  return useQuery<IncomeOverview>({
    queryKey: incomeQueryKeys.overview(periodId),
    queryFn: () => getIncomeOverview(periodId),
    staleTime: 1000 * 60 * 2,
  });
}

export function useIncomeSettingsQuery(options?: { enabled?: boolean }) {
  return useQuery<IncomeSettings>({
    queryKey: incomeQueryKeys.settings,
    queryFn: getIncomeSettings,
    staleTime: 1000 * 60,
    enabled: options?.enabled ?? true,
  });
}
