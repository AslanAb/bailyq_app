import { parseLocalDateIso } from '@/src/lib/local-date';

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

function getLastDayOfMonth(year: number, monthIndex: number) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function getSalaryDateInMonth(year: number, monthIndex: number, salaryDayOfMonth: number) {
  const day = Math.min(salaryDayOfMonth, getLastDayOfMonth(year, monthIndex));

  return new Date(year, monthIndex, day);
}

function getFirstSalaryDateAfter(date: Date, salaryDayOfMonth: number) {
  let year = date.getFullYear();
  let monthIndex = date.getMonth();
  let candidate = getSalaryDateInMonth(year, monthIndex, salaryDayOfMonth);

  if (candidate <= date) {
    monthIndex += 1;

    if (monthIndex > 11) {
      monthIndex = 0;
      year += 1;
    }

    candidate = getSalaryDateInMonth(year, monthIndex, salaryDayOfMonth);
  }

  return candidate;
}

export function getNextSalaryDate(
  salaryDayOfMonth: number,
  fromDate = new Date(),
  periodStartDate?: string
) {
  const today = new Date(fromDate);
  today.setHours(0, 0, 0, 0);

  let candidate: Date;

  if (periodStartDate) {
    const periodStart = parseLocalDateIso(periodStartDate);
    periodStart.setHours(0, 0, 0, 0);

    const periodMonthSalary = getSalaryDateInMonth(
      periodStart.getFullYear(),
      periodStart.getMonth(),
      salaryDayOfMonth
    );

    if (periodStart <= periodMonthSalary) {
      candidate = getSalaryDateInMonth(
        periodStart.getFullYear(),
        periodStart.getMonth() + 1,
        salaryDayOfMonth
      );
    } else {
      candidate = getFirstSalaryDateAfter(periodStart, salaryDayOfMonth);
    }
  } else {
    candidate = getFirstSalaryDateAfter(today, salaryDayOfMonth);
  }

  while (candidate <= today) {
    candidate = getSalaryDateInMonth(
      candidate.getFullYear(),
      candidate.getMonth() + 1,
      salaryDayOfMonth
    );
  }

  return candidate;
}

export function formatSalaryDateLabel(date: Date) {
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
  }).format(date);
}

export function getDaysUntilNextSalary(
  salaryDayOfMonth: number,
  fromDate = new Date(),
  periodStartDate?: string
) {
  const today = new Date(fromDate);
  today.setHours(0, 0, 0, 0);

  const salaryDate = getNextSalaryDate(salaryDayOfMonth, today, periodStartDate);
  const daysUntilNextSalary = Math.max(
    1,
    Math.round((salaryDate.getTime() - today.getTime()) / 86400000)
  );

  return daysUntilNextSalary;
}

export function getPeriodDayMetrics(startDate: string, salaryDayOfMonth: number, fromDate = new Date()) {
  const start = parseLocalDateIso(startDate);
  const today = new Date(fromDate);
  today.setHours(0, 0, 0, 0);

  const daysInPeriod = Math.max(
    1,
    Math.floor((today.getTime() - start.getTime()) / 86400000) + 1
  );
  const daysUntilNextSalary = getDaysUntilNextSalary(salaryDayOfMonth, today, startDate);
  const nextSalaryDateLabel = formatSalaryDateLabel(
    getNextSalaryDate(salaryDayOfMonth, today, startDate)
  );

  return { daysInPeriod, daysUntilNextSalary, nextSalaryDateLabel };
}

export function getSpendableLimits(
  freeMoney: number,
  todayOrdinaryExpensesTotal: number,
  daysUntilNextSalary: number
) {
  if (daysUntilNextSalary <= 0) {
    return {
      nextDaysSpendable: 0,
      todaySpendable: 0,
    };
  }

  const startOfDayFreeMoney = freeMoney + todayOrdinaryExpensesTotal;
  const baseTodayLimit = Math.max(0, Math.floor(startOfDayFreeMoney / daysUntilNextSalary));
  const todaySpendable = Math.max(
    0,
    Math.min(freeMoney, baseTodayLimit - todayOrdinaryExpensesTotal)
  );

  if (daysUntilNextSalary === 1) {
    return {
      nextDaysSpendable: 0,
      todaySpendable,
    };
  }

  const freeMoneyForNextDays = Math.max(0, freeMoney - todaySpendable);
  const nextDaysSpendable = Math.floor(freeMoneyForNextDays / (daysUntilNextSalary - 1));

  return {
    nextDaysSpendable,
    todaySpendable,
  };
}
