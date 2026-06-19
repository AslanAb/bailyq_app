import type { QueryClient } from '@tanstack/react-query';

import { analyticsQueryKeys } from '@/src/features/analytics/analytics.queries';
import { scheduleDailyQuoteRefreshAfterFinancialChange } from '@/src/features/daily-quote/daily-quote.invalidation';
import { expensesQueryKeys } from '@/src/features/expenses/expenses.queries';
import { homeQueryKeys } from '@/src/features/home/home.queries';
import { incomeQueryKeys } from '@/src/features/income/income.queries';
import { reportingPeriodQueryKeys } from '@/src/features/reporting-period/reporting-period.queries';
import { ReportingPeriod } from '@/src/features/reporting-period/reporting-period.types';
import { transactionsQueryKeys } from '@/src/features/transactions/transactions.queries';
import { isValidPeriodId } from '@/src/lib/period-id';
import { mutationInvalidateScope } from '@/src/lib/mutation-invalidate-scope';

export type InvalidateAfterTransactionMeta = {
  expensesPeriodId?: string | null;
  incomePeriodId?: string | null;
  refreshDailyQuote?: boolean;
};

export type InvalidateAfterExpensesMeta = {
  /** `undefined` — все периоды; `null` — активный; `string` — выбранный период */
  expensesPeriodId?: string | null;
  refreshSettings?: boolean;
  refreshObligationTypes?: boolean;
  obligationPlanObligationId?: string;
  refreshDailyQuote?: boolean;
};

export type InvalidateAfterIncomeMeta = {
  incomePeriodId?: string | null;
  refreshSettings?: boolean;
  refreshDailyQuote?: boolean;
};

function resolveExpensesScopedPeriodId(
  expensesPeriodId: string | null | undefined
): string | null | undefined {
  if (expensesPeriodId !== undefined) {
    return expensesPeriodId;
  }

  if (mutationInvalidateScope.expensesPeriodId !== undefined) {
    return mutationInvalidateScope.expensesPeriodId;
  }

  return null;
}

function resolveIncomeScopedPeriodId(
  incomePeriodId: string | null | undefined
): string | null | undefined {
  if (incomePeriodId !== undefined) {
    return incomePeriodId;
  }

  if (mutationInvalidateScope.incomePeriodId !== undefined) {
    return mutationInvalidateScope.incomePeriodId;
  }

  return null;
}

async function invalidateExpensesOverview(
  queryClient: QueryClient,
  expensesPeriodId: string | null | undefined,
  options?: { allPeriods?: boolean; refetchType?: 'active' | 'all' | 'inactive' }
) {
  if (options?.allPeriods) {
    await queryClient.invalidateQueries({
      queryKey: expensesQueryKeys.overviewRoot,
      refetchType: options.refetchType ?? 'all',
    });
    return;
  }

  const scopedPeriodId = resolveExpensesScopedPeriodId(expensesPeriodId);

  if (scopedPeriodId !== undefined) {
    await queryClient.invalidateQueries({
      queryKey: expensesQueryKeys.overview(scopedPeriodId ?? undefined),
      refetchType: options?.refetchType,
    });
    return;
  }

  await queryClient.invalidateQueries({
    queryKey: expensesQueryKeys.overviewRoot,
    refetchType: options?.refetchType,
  });
}

async function invalidateIncomeOverview(
  queryClient: QueryClient,
  incomePeriodId: string | null | undefined
) {
  if (incomePeriodId !== undefined) {
    await queryClient.invalidateQueries({
      queryKey: incomeQueryKeys.overview(incomePeriodId ?? undefined),
    });
    return;
  }

  await queryClient.invalidateQueries({ queryKey: incomeQueryKeys.overviewRoot });
}

function addPeriodId(target: Set<string>, periodId: string | null | undefined, queryClient: QueryClient) {
  if (isValidPeriodId(periodId)) {
    target.add(periodId);
    return;
  }

  if (periodId === null) {
    const activePeriod = queryClient.getQueryData<ReportingPeriod | null>(
      reportingPeriodQueryKeys.active
    );
    if (activePeriod?.id) {
      target.add(activePeriod.id);
    }
  }
}

function collectAnalyticsPeriodIds(
  queryClient: QueryClient,
  periodIds: Array<string | null | undefined>
) {
  const ids = new Set<string>();

  for (const periodId of periodIds) {
    addPeriodId(ids, periodId, queryClient);
  }

  addPeriodId(ids, mutationInvalidateScope.analyticsPeriodId, queryClient);
  addPeriodId(ids, mutationInvalidateScope.expensesPeriodId, queryClient);
  addPeriodId(ids, mutationInvalidateScope.incomePeriodId, queryClient);

  return ids;
}

function shouldRefreshDailyQuoteForExpenses(meta?: InvalidateAfterExpensesMeta) {
  if (meta?.refreshDailyQuote !== undefined) {
    return meta.refreshDailyQuote;
  }

  if (meta?.obligationPlanObligationId) {
    return true;
  }

  if (meta?.refreshSettings || meta?.refreshObligationTypes) {
    return false;
  }

  return true;
}

async function invalidateAnalyticsPeriods(
  queryClient: QueryClient,
  periodIds: Array<string | null | undefined>
) {
  const ids = collectAnalyticsPeriodIds(queryClient, periodIds);

  if (!ids.size) {
    return;
  }

  const tasks: Promise<void>[] = [...ids].map((periodId) =>
    queryClient.invalidateQueries({
      queryKey: analyticsQueryKeys.period(periodId),
    })
  );

  tasks.push(
    queryClient.invalidateQueries({
      predicate: (query) => {
        if (query.queryKey[0] !== analyticsQueryKeys.expensePeriodComparison('', '')[0]) {
          return false;
        }

        const basePeriodId = query.queryKey[1];
        const comparePeriodId = query.queryKey[2];

        return (
          typeof basePeriodId === 'string' &&
          typeof comparePeriodId === 'string' &&
          (ids.has(basePeriodId) || ids.has(comparePeriodId))
        );
      },
    })
  );

  await Promise.all(tasks);
}

/**
 * Refetch expenses/income for the current tab and home dashboard when it is still mounted.
 * On web, tab screens often stay mounted in the background — refetchType 'none' left home stale until manual refresh.
 */
export async function invalidateAfterTransaction(
  queryClient: QueryClient,
  meta?: InvalidateAfterTransactionMeta
) {
  const expensesPeriodId = resolveExpensesScopedPeriodId(meta?.expensesPeriodId);
  const incomePeriodId = resolveIncomeScopedPeriodId(meta?.incomePeriodId);

  const tasks: Promise<void>[] = [
    invalidateExpensesOverview(queryClient, expensesPeriodId),
    invalidateIncomeOverview(queryClient, incomePeriodId),
    queryClient.invalidateQueries({ queryKey: transactionsQueryKeys.overview }),
    queryClient.invalidateQueries({
      queryKey: homeQueryKeys.dashboard,
    }),
    invalidateAnalyticsPeriods(queryClient, [expensesPeriodId, incomePeriodId]),
  ];

  await Promise.all(tasks);

  if (meta?.refreshDailyQuote !== false) {
    scheduleDailyQuoteRefreshAfterFinancialChange(queryClient);
  }
}

/** Обязательные расходы, категории/типы, планы по периодам */
export async function invalidateAfterExpensesChange(
  queryClient: QueryClient,
  meta?: InvalidateAfterExpensesMeta
) {
  const expensesPeriodId = resolveExpensesScopedPeriodId(meta?.expensesPeriodId);
  const refreshCatalog = meta?.refreshSettings || meta?.refreshObligationTypes;

  const tasks: Promise<void>[] = [
    invalidateExpensesOverview(queryClient, expensesPeriodId, {
      allPeriods: refreshCatalog,
      refetchType: refreshCatalog ? 'all' : undefined,
    }),
    queryClient.invalidateQueries({
      queryKey: homeQueryKeys.dashboard,
    }),
    invalidateAnalyticsPeriods(queryClient, [expensesPeriodId]),
  ];

  if (meta?.refreshSettings) {
    tasks.push(
      queryClient.invalidateQueries({
        queryKey: expensesQueryKeys.settings,
        refetchType: 'all',
      })
    );
  }

  if (meta?.refreshObligationTypes) {
    tasks.push(
      queryClient.invalidateQueries({
        queryKey: expensesQueryKeys.obligationTypes,
        refetchType: 'all',
      })
    );
  }

  if (meta?.obligationPlanObligationId) {
    tasks.push(
      queryClient.invalidateQueries({
        queryKey: expensesQueryKeys.obligationPlans(meta.obligationPlanObligationId),
      })
    );
  }

  await Promise.all(tasks);

  if (shouldRefreshDailyQuoteForExpenses(meta)) {
    scheduleDailyQuoteRefreshAfterFinancialChange(queryClient);
  }
}

/** Категории доходов и прочие изменения на экране доходов */
export async function invalidateAfterIncomeChange(
  queryClient: QueryClient,
  meta?: InvalidateAfterIncomeMeta
) {
  const incomePeriodId = resolveIncomeScopedPeriodId(meta?.incomePeriodId);

  const tasks: Promise<void>[] = [
    invalidateIncomeOverview(queryClient, incomePeriodId),
    queryClient.invalidateQueries({
      queryKey: homeQueryKeys.dashboard,
    }),
    invalidateAnalyticsPeriods(queryClient, [incomePeriodId]),
  ];

  if (meta?.refreshSettings) {
    tasks.push(
      queryClient.invalidateQueries({
        queryKey: incomeQueryKeys.settings,
        refetchType: 'all',
      })
    );
  }

  await Promise.all(tasks);

  if (meta?.refreshDailyQuote !== false && !meta?.refreshSettings) {
    scheduleDailyQuoteRefreshAfterFinancialChange(queryClient);
  }
}

/** День зарплаты влияет на графики аналитики */
export async function invalidateAfterSalarySettingsChange(queryClient: QueryClient) {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: homeQueryKeys.dashboard }),
    invalidateAnalyticsPeriods(queryClient, [null]),
  ]);

  scheduleDailyQuoteRefreshAfterFinancialChange(queryClient);
}
