import { useMutation, useQueryClient } from '@tanstack/react-query';

import { incomeQueryKeys } from '@/src/features/income/income.queries';
import {
  createIncomeSource,
  CreateIncomeSourceInput,
  updateIncomeSource,
  UpdateIncomeSourceInput,
} from '@/src/features/income/income.repository';

export function useCreateIncomeSourceMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateIncomeSourceInput) => createIncomeSource(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: incomeQueryKeys.overview });
    },
  });
}

export function useUpdateIncomeSourceMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateIncomeSourceInput) => updateIncomeSource(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: incomeQueryKeys.overview });
    },
  });
}
