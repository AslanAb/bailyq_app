import { useQuery } from '@tanstack/react-query';

import { getIncomeOverview, getIncomeSettings } from '@/src/features/income/income.repository';
import { IncomeOverview, IncomeSettings } from '@/src/features/income/income.types';

export const incomeQueryKeys = {
  overview: ['income-overview'] as const,
  settings: ['income-settings'] as const,
};

export function useIncomeOverviewQuery() {
  return useQuery<IncomeOverview>({
    queryKey: incomeQueryKeys.overview,
    queryFn: getIncomeOverview,
    staleTime: 1000 * 60 * 2,
  });
}

export function useIncomeSettingsQuery() {
  return useQuery<IncomeSettings>({
    queryKey: incomeQueryKeys.settings,
    queryFn: getIncomeSettings,
    staleTime: 1000 * 60,
  });
}
