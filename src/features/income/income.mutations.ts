import { useMutation, useQueryClient } from '@tanstack/react-query';

import { incomeQueryKeys } from '@/src/features/income/income.queries';
import {
  createIncomeCategory,
  CreateIncomeCategoryInput,
  saveQuickIncomeCategories,
} from '@/src/features/income/income.repository';

async function invalidateIncomeQueries(queryClient: ReturnType<typeof useQueryClient>) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: incomeQueryKeys.overview }),
    queryClient.invalidateQueries({ queryKey: incomeQueryKeys.settings }),
  ]);
}

export function useSaveQuickIncomeCategoriesMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (categoryIds: string[]) => saveQuickIncomeCategories(categoryIds),
    onSuccess: async () => {
      await invalidateIncomeQueries(queryClient);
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
