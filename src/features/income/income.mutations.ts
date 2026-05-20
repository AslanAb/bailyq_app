import { useMutation, useQueryClient } from '@tanstack/react-query';

import { incomeQueryKeys } from '@/src/features/income/income.queries';
import {
  archiveIncomeCategory,
  createIncomeCategory,
  CreateIncomeCategoryInput,
  updateIncomeCategory,
  UpdateIncomeCategoryInput,
} from '@/src/features/income/income.repository';

async function invalidateIncomeQueries(queryClient: ReturnType<typeof useQueryClient>) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: incomeQueryKeys.overview }),
    queryClient.invalidateQueries({ queryKey: incomeQueryKeys.settings }),
  ]);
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
