import type { QueryClient } from '@tanstack/react-query';

import {
  dailyQuoteQueryKeys,
  getDailyQuoteLocalDate,
} from '@/src/features/daily-quote/daily-quote.queries';
import { fetchDailyQuote } from '@/src/features/daily-quote/daily-quote.repository';

export async function refreshDailyQuoteAfterFinancialChange(queryClient: QueryClient) {
  const localDate = getDailyQuoteLocalDate();
  const queryKey = dailyQuoteQueryKeys.forDate(localDate);

  try {
    await queryClient.fetchQuery({
      queryKey,
      queryFn: () => fetchDailyQuote({ refresh: true }),
      staleTime: 0,
    });
  } catch {
    await queryClient.invalidateQueries({ queryKey });
  }
}

export function scheduleDailyQuoteRefreshAfterFinancialChange(queryClient: QueryClient) {
  void refreshDailyQuoteAfterFinancialChange(queryClient);
}
