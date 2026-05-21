import { useQuery } from '@tanstack/react-query';

import { getTransactionsOverview } from '@/src/features/transactions/transactions.repository';
import { TransactionsOverview } from '@/src/features/transactions/transactions.types';

export const transactionsQueryKeys = {
  overview: ['transactions-overview'] as const,
};

export function useTransactionsOverviewQuery() {
  return useQuery<TransactionsOverview>({
    queryKey: transactionsQueryKeys.overview,
    queryFn: getTransactionsOverview,
    staleTime: 1000 * 60,
  });
}
