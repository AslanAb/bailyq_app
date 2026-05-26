export const DEFAULT_SALARY_DAY_OF_MONTH = 10;

export function normalizeSalaryDayOfMonth(value: number | string | null | undefined) {
  const parsed =
    typeof value === 'string'
      ? Number.parseInt(value, 10)
      : typeof value === 'number'
        ? value
        : Number.NaN;

  if (!Number.isInteger(parsed) || parsed < 1 || parsed > 31) {
    return DEFAULT_SALARY_DAY_OF_MONTH;
  }

  return parsed;
}
