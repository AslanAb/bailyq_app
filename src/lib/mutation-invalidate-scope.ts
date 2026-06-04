/** Период для точечной инвалидации при mutate с экрана вкладки */
export const mutationInvalidateScope = {
  expensesPeriodId: undefined as string | null | undefined,
  incomePeriodId: undefined as string | null | undefined,
  analyticsPeriodId: undefined as string | null | undefined,
};

export function setExpensesInvalidateScope(periodId: string | null | undefined) {
  mutationInvalidateScope.expensesPeriodId = periodId;
}

export function setIncomeInvalidateScope(periodId: string | null | undefined) {
  mutationInvalidateScope.incomePeriodId = periodId;
}

export function setAnalyticsInvalidateScope(periodId: string | null | undefined) {
  mutationInvalidateScope.analyticsPeriodId = periodId;
}
