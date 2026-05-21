import { useQuery } from '@tanstack/react-query';

import {
  getExpensesOverview,
  getExpenseSettings,
  getObligationPeriodPlans,
  getObligationTypeSettings,
} from '@/src/features/expenses/expenses.repository';
import {
  ExpensesOverview,
  ExpenseSettings,
  ObligationTypeSettings,
} from '@/src/features/expenses/expenses.types';

export const expensesQueryKeys = {
  obligationPlans: (obligationId: string) => ['obligation-month-plans', obligationId] as const,
  obligationTypes: ['expense-obligation-types'] as const,
  overview: ['expenses-overview'] as const,
  settings: ['expense-settings'] as const,
};

export function useExpensesOverviewQuery() {
  return useQuery<ExpensesOverview>({
    queryKey: expensesQueryKeys.overview,
    queryFn: getExpensesOverview,
    staleTime: 1000 * 60 * 2,
  });
}

export function useExpenseSettingsQuery() {
  return useQuery<ExpenseSettings>({
    queryKey: expensesQueryKeys.settings,
    queryFn: getExpenseSettings,
    staleTime: 1000 * 60,
  });
}

export function useObligationTypeSettingsQuery() {
  return useQuery<ObligationTypeSettings>({
    queryKey: expensesQueryKeys.obligationTypes,
    queryFn: getObligationTypeSettings,
    staleTime: 1000 * 60,
  });
}

export function useObligationPeriodPlansQuery(obligationId: string | null) {
  return useQuery({
    queryKey: obligationId
      ? expensesQueryKeys.obligationPlans(obligationId)
      : ['obligation-period-plans', 'new'],
    queryFn: () => getObligationPeriodPlans(obligationId!),
    enabled: !!obligationId,
    staleTime: 1000 * 30,
  });
}
