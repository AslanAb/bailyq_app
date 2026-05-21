import { useMutation, useQueryClient } from '@tanstack/react-query';

import { homeQueryKeys } from '@/src/features/home/home.queries';
import { incomeQueryKeys } from '@/src/features/income/income.queries';
import {
  archiveIncomeCategory,
  createIncomeCategory,
  createIncomeTransaction,
  CreateIncomeCategoryInput,
  updateIncomeCategory,
  UpdateIncomeCategoryInput,
} from '@/src/features/income/income.repository';
import { CreateIncomeTransactionInput } from '@/src/features/income/income.types';

import { transactionsQueryKeys } from '@/src/features/transactions/transactions.queries';

async function invalidateIncomeQueries(queryClient: ReturnType<typeof useQueryClient>) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: incomeQueryKeys.overview }),
    queryClient.invalidateQueries({ queryKey: incomeQueryKeys.settings }),
    queryClient.invalidateQueries({ queryKey: transactionsQueryKeys.overview }),
  ]);
}

export function useCreateIncomeTransactionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateIncomeTransactionInput) => createIncomeTransaction(input),
    onSuccess: async () => {
      await invalidateIncomeQueries(queryClient);
      await queryClient.invalidateQueries({ queryKey: homeQueryKeys.dashboard });
    },
  });
}

export function useCreateIncomeCategoryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateIncomeCategoryInput) => createIncomeCategory(input),
    onSuccess: async () => {
      await invalidateIncomeQueries(queryClient);
    },
  });
}

export function useArchiveIncomeCategoryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (categoryId: string) => archiveIncomeCategory(categoryId),
    onSuccess: async () => {
      await invalidateIncomeQueries(queryClient);
    },
  });
}

export function useUpdateIncomeCategoryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateIncomeCategoryInput) => updateIncomeCategory(input),
    onSuccess: async () => {
      await invalidateIncomeQueries(queryClient);
    },
  });
}
