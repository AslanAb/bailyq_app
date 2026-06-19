import { useMutation, useQueryClient } from '@tanstack/react-query';

import {
  dailyQuoteQueryKeys,
  getDailyQuoteLocalDate,
} from '@/src/features/daily-quote/daily-quote.queries';
import { fetchDailyQuote } from '@/src/features/daily-quote/daily-quote.repository';

export function useRefreshDailyQuoteMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => fetchDailyQuote({ refresh: true }),
    onSuccess: (data) => {
      queryClient.setQueryData(dailyQuoteQueryKeys.forDate(getDailyQuoteLocalDate()), data);
    },
  });
}
