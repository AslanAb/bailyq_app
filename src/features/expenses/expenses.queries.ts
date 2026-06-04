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
  overview: (periodId?: string) => ['expenses-overview', periodId ?? 'active'] as const,
  overviewRoot: ['expenses-overview'] as const,
  settings: ['expense-settings'] as const,
};

export function useExpensesOverviewQuery(
  periodId?: string,
  options?: { enabled?: boolean }
) {
  return useQuery<ExpensesOverview>({
    queryKey: expensesQueryKeys.overview(periodId),
    queryFn: () => getExpensesOverview(periodId),
    staleTime: 1000 * 60 * 2,
    enabled: options?.enabled ?? true,
  });
}

export function useExpenseSettingsQuery(options?: { enabled?: boolean }) {
  return useQuery<ExpenseSettings>({
    queryKey: expensesQueryKeys.settings,
    queryFn: getExpenseSettings,
    staleTime: 1000 * 60,
    enabled: options?.enabled ?? true,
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
