import { useMutation, useQueryClient } from '@tanstack/react-query';

import { analyticsQueryKeys } from '@/src/features/analytics/analytics.queries';
import {
  adjustSavingsGoalAmount,
  archiveExpenseCategory,
  archiveObligation,
  archiveObligationType,
  archiveSavingsGoal,
  createExpenseCategory,
  CreateExpenseCategoryInput,
  createObligation,
  CreateObligationInput,
  createObligationType,
  CreateObligationTypeInput,
  createPiggyBankMovement,
  CreatePiggyBankMovementInput,
  createSavingsGoal,
  CreateSavingsGoalInput,
  saveObligationPeriodPlans,
  SaveObligationPeriodPlansInput,
  updateExpenseCategory,
  UpdateExpenseCategoryInput,
  updateObligation,
  UpdateObligationInput,
  updateObligationType,
  UpdateObligationTypeInput,
  updateSavingsGoal,
  UpdateSavingsGoalInput,
} from '@/src/features/expenses/expenses.repository';
import { AdjustSavingsGoalAmountInput } from '@/src/features/expenses/expenses.types';
import {
  invalidateAfterExpensesChange,
  type InvalidateAfterExpensesMeta,
} from '@/src/features/transactions/invalidate-after-transaction';
import { mutationInvalidateScope } from '@/src/lib/mutation-invalidate-scope';

function invalidateFromExpensesContext(
  queryClient: ReturnType<typeof useQueryClient>,
  extra?: InvalidateAfterExpensesMeta
) {
  const expensesPeriodId =
    extra?.expensesPeriodId !== undefined
      ? extra.expensesPeriodId
      : mutationInvalidateScope.expensesPeriodId !== undefined
        ? mutationInvalidateScope.expensesPeriodId
        : null;

  return invalidateAfterExpensesChange(queryClient, {
    ...extra,
    expensesPeriodId,
  });
}

export function useCreateExpenseCategoryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateExpenseCategoryInput) => createExpenseCategory(input),
    onSuccess: () =>
      invalidateFromExpensesContext(queryClient, {
        expensesPeriodId: null,
        refreshSettings: true,
      }),
  });
}

export function useUpdateExpenseCategoryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateExpenseCategoryInput) => updateExpenseCategory(input),
    onSuccess: () =>
      invalidateFromExpensesContext(queryClient, {
        expensesPeriodId: null,
        refreshSettings: true,
      }),
  });
}

export function useArchiveExpenseCategoryMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (categoryId: string) => archiveExpenseCategory(categoryId),
    onSuccess: () =>
      invalidateFromExpensesContext(queryClient, {
        expensesPeriodId: null,
        refreshSettings: true,
      }),
  });
}

export function useCreateObligationTypeMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateObligationTypeInput) => createObligationType(input),
    onSuccess: () =>
      invalidateFromExpensesContext(queryClient, {
        expensesPeriodId: null,
        refreshSettings: true,
        refreshObligationTypes: true,
      }),
  });
}

export function useUpdateObligationTypeMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateObligationTypeInput) => updateObligationType(input),
    onSuccess: () =>
      invalidateFromExpensesContext(queryClient, {
        expensesPeriodId: null,
        refreshSettings: true,
        refreshObligationTypes: true,
      }),
  });
}

export function useArchiveObligationTypeMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (typeId: string) => archiveObligationType(typeId),
    onSuccess: () =>
      invalidateFromExpensesContext(queryClient, {
        expensesPeriodId: null,
        refreshSettings: true,
        refreshObligationTypes: true,
      }),
  });
}

export function useCreateObligationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateObligationInput) => createObligation(input),
    onSuccess: () => invalidateFromExpensesContext(queryClient),
  });
}

export function useUpdateObligationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateObligationInput) => updateObligation(input),
    onSuccess: () => invalidateFromExpensesContext(queryClient),
  });
}

export function useArchiveObligationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (obligationId: string) => archiveObligation(obligationId),
    onSuccess: () => invalidateFromExpensesContext(queryClient),
  });
}

export function useSaveObligationPeriodPlansMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: SaveObligationPeriodPlansInput) => saveObligationPeriodPlans(input),
    onSuccess: (_data, variables) =>
      invalidateFromExpensesContext(queryClient, {
        obligationPlanObligationId: variables.obligationId,
      }),
  });
}

export function useCreatePiggyBankMovementMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreatePiggyBankMovementInput) => createPiggyBankMovement(input),
    onSuccess: (_data, variables) =>
      invalidateFromExpensesContext(queryClient, {
        expensesPeriodId: variables.periodId,
      }),
  });
}

export function useCreateSavingsGoalMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateSavingsGoalInput) => createSavingsGoal(input),
    onSuccess: () => invalidateFromExpensesContext(queryClient),
  });
}

export function useUpdateSavingsGoalMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateSavingsGoalInput) => updateSavingsGoal(input),
    onSuccess: () => invalidateFromExpensesContext(queryClient),
  });
}

export function useAdjustSavingsGoalAmountMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: AdjustSavingsGoalAmountInput) => adjustSavingsGoalAmount(input),
    onSuccess: (_data, variables) =>
      invalidateFromExpensesContext(queryClient, {
        expensesPeriodId: variables.periodId,
      }),
  });
}

export function useArchiveSavingsGoalMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (goalId: string) => archiveSavingsGoal(goalId),
    onSuccess: async () => {
      await invalidateFromExpensesContext(queryClient);
      await queryClient.invalidateQueries({
        predicate: (query) => query.queryKey[0] === analyticsQueryKeys.period('')[0],
      });
    },
  });
}
