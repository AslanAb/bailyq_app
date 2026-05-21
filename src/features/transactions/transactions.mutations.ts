import { useMutation, useQueryClient } from '@tanstack/react-query';

import { expensesQueryKeys } from '@/src/features/expenses/expenses.queries';
import { homeQueryKeys } from '@/src/features/home/home.queries';
import { incomeQueryKeys } from '@/src/features/income/income.queries';
import { reportingPeriodQueryKeys } from '@/src/features/reporting-period/reporting-period.queries';
import {
  createExpenseTransaction,
  createIncomeTransaction,
} from '@/src/features/transactions/transactions.repository';
import {
  CreateExpenseTransactionInput,
  CreateIncomeTransactionInput,
} from '@/src/features/transactions/transactions.types';
import { transactionsQueryKeys } from '@/src/features/transactions/transactions.queries';

async function invalidateTransactionQueries(queryClient: ReturnType<typeof useQueryClient>) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: transactionsQueryKeys.overview }),
    queryClient.invalidateQueries({ queryKey: incomeQueryKeys.overview }),
    queryClient.invalidateQueries({ queryKey: expensesQueryKeys.overview }),
    queryClient.invalidateQueries({ queryKey: homeQueryKeys.dashboard }),
    queryClient.invalidateQueries({ queryKey: reportingPeriodQueryKeys.active }),
  ]);
}

export function useCreateIncomeTransactionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateIncomeTransactionInput) => createIncomeTransaction(input),
    onSuccess: async () => {
      await invalidateTransactionQueries(queryClient);
    },
  });
}

export function useCreateExpenseTransactionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateExpenseTransactionInput) => createExpenseTransaction(input),
    onSuccess: async () => {
      await invalidateTransactionQueries(queryClient);
    },
  });
}
