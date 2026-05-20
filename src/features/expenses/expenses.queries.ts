import { useQuery } from '@tanstack/react-query';

import {
  getExpensesOverview,
  getExpenseSettings,
  getObligationTypeSettings,
} from '@/src/features/expenses/expenses.repository';
import {
  ExpensesOverview,
  ExpenseSettings,
  ObligationTypeSettings,
} from '@/src/features/expenses/expenses.types';

export const expensesQueryKeys = {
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
