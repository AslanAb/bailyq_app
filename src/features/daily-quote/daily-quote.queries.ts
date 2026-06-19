import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import {
  fetchDailyQuote,
  getMsUntilLocalMidnight,
} from '@/src/features/daily-quote/daily-quote.repository';
import { getDeviceTimezone, getLocalDateIso } from '@/src/lib/local-date';

export const dailyQuoteQueryKeys = {
  root: ['daily-quote'] as const,
  forDate: (localDate: string) => ['daily-quote', localDate] as const,
};

export function getDailyQuoteLocalDate() {
  return getLocalDateIso(getDeviceTimezone());
}

export function useDailyQuoteQuery() {
  const queryClient = useQueryClient();
  const timezone = getDeviceTimezone();
  const localDate = getDailyQuoteLocalDate();

  const query = useQuery({
    queryKey: dailyQuoteQueryKeys.forDate(localDate),
    queryFn: () => fetchDailyQuote(),
    staleTime: getMsUntilLocalMidnight(timezone),
    gcTime: getMsUntilLocalMidnight(timezone),
    retry: 1,
  });

  useEffect(() => {
    const msUntilMidnight = getMsUntilLocalMidnight(timezone);

    const timer = setTimeout(() => {
      void queryClient.invalidateQueries({ queryKey: dailyQuoteQueryKeys.root });
    }, msUntilMidnight + 1_000);

    return () => clearTimeout(timer);
  }, [localDate, queryClient, timezone]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active') {
        return;
      }

      const today = getDailyQuoteLocalDate();

      if (today !== localDate) {
        void queryClient.invalidateQueries({ queryKey: dailyQuoteQueryKeys.root });
      }
    });

    return () => subscription.remove();
  }, [localDate, queryClient]);

  return query;
}
