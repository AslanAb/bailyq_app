import { useMutation, useQueryClient } from '@tanstack/react-query';

import { invalidateAfterTransaction } from '@/src/features/transactions/invalidate-after-transaction';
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

function invalidateFromTransactionScope(queryClient: ReturnType<typeof useQueryClient>) {
  return invalidateAfterTransaction(queryClient);
}

export function useCreateIncomeTransactionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateIncomeTransactionInput) => createIncomeTransaction(input),
    onSuccess: () => invalidateFromTransactionScope(queryClient),
  });
}

export function useCreateExpenseTransactionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateExpenseTransactionInput) => createExpenseTransaction(input),
    onSuccess: () => invalidateFromTransactionScope(queryClient),
  });
}

export function useUpdateIncomeTransactionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateIncomeTransactionInput) => updateIncomeTransaction(input),
    onSuccess: () => invalidateFromTransactionScope(queryClient),
  });
}

export function useUpdateExpenseTransactionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateExpenseTransactionInput) => updateExpenseTransaction(input),
    onSuccess: () => invalidateFromTransactionScope(queryClient),
  });
}

export function useDeleteTransactionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (transactionId: string) => deleteTransaction(transactionId),
    onSuccess: () => invalidateFromTransactionScope(queryClient),
  });
}
