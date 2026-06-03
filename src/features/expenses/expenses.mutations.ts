import { useMutation, useQueryClient } from '@tanstack/react-query';

import { expensesQueryKeys } from '@/src/features/expenses/expenses.queries';
import { homeQueryKeys } from '@/src/features/home/home.queries';
import { reportingPeriodQueryKeys } from '@/src/features/reporting-period/reporting-period.queries';
import {
  archiveExpenseCategory,
  archiveObligation,
  archiveObligationType,
  createExpenseCategory,
  CreateExpenseCategoryInput,
  createObligation,
  CreateObligationInput,
  createObligationType,
  CreateObligationTypeInput,
  saveObligationPeriodPlans,
  SaveObligationPeriodPlansInput,
  updateExpenseCategory,
  UpdateExpenseCategoryInput,
  updateObligation,
  UpdateObligationInput,
  updateObligationType,
  UpdateObligationTypeInput,
} from '@/src/features/expenses/expenses.repository';

import { transactionsQueryKeys } from '@/src/features/transactions/transactions.queries';

async function invalidateExpenseQueries(queryClient: ReturnType<typeof useQueryClient>) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: expensesQueryKeys.overviewRoot }),
    queryClient.invalidateQueries({ queryKey: expensesQueryKeys.settings }),
    queryClient.invalidateQueries({ queryKey: expensesQueryKeys.obligationTypes }),
    queryClient.invalidateQueries({ queryKey: homeQueryKeys.dashboard }),
    queryClient.invalidateQueries({ queryKey: transactionsQueryKeys.overview }),
  ]);
}

export function useCreateExpenseCategoryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateExpenseCategoryInput) => createExpenseCategory(input),
    onSuccess: async () => {
      await invalidateExpenseQueries(queryClient);
    },
  });
}

export function useUpdateExpenseCategoryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateExpenseCategoryInput) => updateExpenseCategory(input),
    onSuccess: async () => {
      await invalidateExpenseQueries(queryClient);
    },
  });
}

export function useArchiveExpenseCategoryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (categoryId: string) => archiveExpenseCategory(categoryId),
    onSuccess: async () => {
      await invalidateExpenseQueries(queryClient);
    },
  });
}

export function useCreateObligationTypeMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateObligationTypeInput) => createObligationType(input),
    onSuccess: async () => {
      await invalidateExpenseQueries(queryClient);
    },
  });
}

export function useUpdateObligationTypeMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateObligationTypeInput) => updateObligationType(input),
    onSuccess: async () => {
      await invalidateExpenseQueries(queryClient);
    },
  });
}

export function useArchiveObligationTypeMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (typeId: string) => archiveObligationType(typeId),
    onSuccess: async () => {
      await invalidateExpenseQueries(queryClient);
    },
  });
}

export function useCreateObligationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateObligationInput) => createObligation(input),
    onSuccess: async () => {
      await invalidateExpenseQueries(queryClient);
    },
  });
}

export function useUpdateObligationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateObligationInput) => updateObligation(input),
    onSuccess: async () => {
      await invalidateExpenseQueries(queryClient);
    },
  });
}

export function useArchiveObligationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (obligationId: string) => archiveObligation(obligationId),
    onSuccess: async () => {
      await invalidateExpenseQueries(queryClient);
    },
  });
}

export function useSaveObligationPeriodPlansMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: SaveObligationPeriodPlansInput) => saveObligationPeriodPlans(input),
    onSuccess: async (_data, variables) => {
      await invalidateExpenseQueries(queryClient);
      await queryClient.invalidateQueries({
        queryKey: expensesQueryKeys.obligationPlans(variables.obligationId),
      });
      await queryClient.invalidateQueries({ queryKey: reportingPeriodQueryKeys.active });
    },
  });
}
