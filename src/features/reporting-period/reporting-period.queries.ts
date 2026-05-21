import { useQuery } from '@tanstack/react-query';

import { getActiveReportingPeriod } from '@/src/features/reporting-period/reporting-period.repository';
import { ReportingPeriod } from '@/src/features/reporting-period/reporting-period.types';

export const reportingPeriodQueryKeys = {
  active: ['active-reporting-period'] as const,
};

export function useActiveReportingPeriodQuery() {
  return useQuery<ReportingPeriod | null>({
    queryKey: reportingPeriodQueryKeys.active,
    queryFn: getActiveReportingPeriod,
    staleTime: 1000 * 30,
  });
}
