import { useMutation, useQueryClient } from '@tanstack/react-query';

import { homeQueryKeys } from '@/src/features/home/home.queries';
import { incomeQueryKeys } from '@/src/features/income/income.queries';
import {
  createSalaryHistoryEntry,
  CreateSalaryHistoryInput,
} from '@/src/features/salary-history/salary-history.repository';

export function useCreateSalaryHistoryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateSalaryHistoryInput) => createSalaryHistoryEntry(input),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: incomeQueryKeys.overview }),
        queryClient.invalidateQueries({ queryKey: homeQueryKeys.dashboard }),
      ]);
    },
  });
}
