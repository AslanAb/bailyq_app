import type { QueryClient } from '@tanstack/react-query';

import {
  dailyQuoteQueryKeys,
  getDailyQuoteLocalDate,
} from '@/src/features/daily-quote/daily-quote.queries';

export async function refreshDailyQuoteAfterFinancialChange(queryClient: QueryClient) {
  const localDate = getDailyQuoteLocalDate();

  await queryClient.invalidateQueries({
    queryKey: dailyQuoteQueryKeys.forDate(localDate),
  });
}

export function scheduleDailyQuoteRefreshAfterFinancialChange(queryClient: QueryClient) {
  void refreshDailyQuoteAfterFinancialChange(queryClient).catch(() => {
    // Background quote refresh must never break financial actions (piggy bank, etc.).
  });
}
