import { useQuery } from '@tanstack/react-query';

import { getHomeDashboard } from '@/src/features/home/home.repository';

export const homeQueryKeys = {
  dashboard: ['home-dashboard'] as const,
};

export function useHomeDashboardQuery() {
  return useQuery({
    queryKey: homeQueryKeys.dashboard,
    queryFn: getHomeDashboard,
    staleTime: 1000 * 60 * 2,
  });
}
