import { useMutation, useQueryClient } from '@tanstack/react-query';

import { expensesQueryKeys } from '@/src/features/expenses/expenses.queries';
import { analyticsQueryKeys } from '@/src/features/analytics/analytics.queries';
import { homeQueryKeys } from '@/src/features/home/home.queries';
import { incomeQueryKeys } from '@/src/features/income/income.queries';
import { reportingPeriodQueryKeys } from '@/src/features/reporting-period/reporting-period.queries';
import {
  createExpenseTransaction,
  createIncomeTransaction,
  deleteTransaction,
  updateExpenseTransaction,
  updateIncomeTransaction,
} from '@/src/features/transactions/transactions.repository';
import {
  CreateExpenseTransactionInput,
  CreateIncomeTransactionInput,
  UpdateExpenseTransactionInput,
  UpdateIncomeTransactionInput,
} from '@/src/features/transactions/transactions.types';
import { transactionsQueryKeys } from '@/src/features/transactions/transactions.queries';

async function invalidateTransactionQueries(queryClient: ReturnType<typeof useQueryClient>) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: transactionsQueryKeys.overview }),
    queryClient.invalidateQueries({ queryKey: incomeQueryKeys.overviewRoot }),
    queryClient.invalidateQueries({ queryKey: expensesQueryKeys.overviewRoot }),
    queryClient.invalidateQueries({ queryKey: homeQueryKeys.dashboard }),
    queryClient.invalidateQueries({ queryKey: reportingPeriodQueryKeys.active }),
    queryClient.invalidateQueries({ queryKey: analyticsQueryKeys.periods }),
    queryClient.invalidateQueries({ queryKey: analyticsQueryKeys.comparison }),
    queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] === 'analytics-period' }),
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

export function useUpdateIncomeTransactionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateIncomeTransactionInput) => updateIncomeTransaction(input),
    onSuccess: async () => {
      await invalidateTransactionQueries(queryClient);
    },
  });
}

export function useUpdateExpenseTransactionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateExpenseTransactionInput) => updateExpenseTransaction(input),
    onSuccess: async () => {
      await invalidateTransactionQueries(queryClient);
    },
  });
}

export function useDeleteTransactionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (transactionId: string) => deleteTransaction(transactionId),
    onSuccess: async () => {
      await invalidateTransactionQueries(queryClient);
    },
  });
}
