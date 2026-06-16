import { useQuery } from '@tanstack/react-query';

import {
  fetchDailyQuote,
  getDeviceTimezone,
  getMsUntilLocalMidnight,
} from '@/src/features/daily-quote/daily-quote.repository';

export const dailyQuoteQueryKeys = {
  current: ['daily-quote'] as const,
};

export function useDailyQuoteQuery() {
  const timezone = getDeviceTimezone();

  return useQuery({
    queryKey: dailyQuoteQueryKeys.current,
    queryFn: () => fetchDailyQuote(),
    staleTime: getMsUntilLocalMidnight(timezone),
    gcTime: getMsUntilLocalMidnight(timezone),
    retry: 1,
  });
}
