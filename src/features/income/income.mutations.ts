import { useMutation, useQueryClient } from '@tanstack/react-query';

import {
  archiveIncomeCategory,
  createIncomeCategory,
  CreateIncomeCategoryInput,
  updateIncomeCategory,
  UpdateIncomeCategoryInput,
} from '@/src/features/income/income.repository';
import {
  invalidateAfterIncomeChange,
  type InvalidateAfterIncomeMeta,
} from '@/src/features/transactions/invalidate-after-transaction';
import { mutationInvalidateScope } from '@/src/lib/mutation-invalidate-scope';

function invalidateFromIncomeContext(
  queryClient: ReturnType<typeof useQueryClient>,
  extra?: InvalidateAfterIncomeMeta
) {
  const incomePeriodId =
    extra?.incomePeriodId !== undefined
      ? extra.incomePeriodId
      : mutationInvalidateScope.incomePeriodId !== undefined
        ? mutationInvalidateScope.incomePeriodId
        : null;

  return invalidateAfterIncomeChange(queryClient, {
    ...extra,
    incomePeriodId,
  });
}

export function useCreateIncomeCategoryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateIncomeCategoryInput) => createIncomeCategory(input),
    onSuccess: () =>
      invalidateFromIncomeContext(queryClient, {
        incomePeriodId: null,
        refreshSettings: true,
      }),
  });
}

export function useArchiveIncomeCategoryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (categoryId: string) => archiveIncomeCategory(categoryId),
    onSuccess: () =>
      invalidateFromIncomeContext(queryClient, {
        incomePeriodId: null,
        refreshSettings: true,
      }),
  });
}

export function useUpdateIncomeCategoryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateIncomeCategoryInput) => updateIncomeCategory(input),
    onSuccess: () =>
      invalidateFromIncomeContext(queryClient, {
        incomePeriodId: null,
        refreshSettings: true,
      }),
  });
}
