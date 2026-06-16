import { useMutation, useQueryClient } from '@tanstack/react-query';

import { fetchDailyQuote } from '@/src/features/daily-quote/daily-quote.repository';
import { dailyQuoteQueryKeys } from '@/src/features/daily-quote/daily-quote.queries';

export function useRefreshDailyQuoteMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => fetchDailyQuote({ refresh: true }),
    onSuccess: (data) => {
      queryClient.setQueryData(dailyQuoteQueryKeys.current, data);
    },
  });
}
