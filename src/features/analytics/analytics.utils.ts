import {
  AnalyticsObligationRow,
  CategoryBreakdownItem,
  DailySeriesPoint,
  ObligationTypeBreakdownItem,
  PeriodComparisonRow,
  PeriodDashboard,
  PeriodInsight,
  TopTransactionItem,
  ExpenseDonutItem,
  ExpensePeriodComparisonItem,
  PiggyBankMovementForChart,
} from '@/src/features/analytics/analytics.types';
import { TransactionItem } from '@/src/features/transactions/transactions.types';
import { normalizeSalaryDayOfMonth } from '@/src/features/profile/profile.constants';
import { ZhanekoColors } from '@/src/theme/colors';
import { ZHANEKO_CHART_PALETTE, ZHANEKO_PALETTE } from '@/src/theme/themes';

const CHART_PALETTE = [
  ZhanekoColors.income,
  ZhanekoColors.expense,
  ZHANEKO_CHART_PALETTE.purple,
  ZHANEKO_CHART_PALETTE.blue,
  ZHANEKO_CHART_PALETTE.orange,
  ZHANEKO_CHART_PALETTE.cyan,
  ZHANEKO_CHART_PALETTE.pink,
  ZHANEKO_CHART_PALETTE.green,
  ZHANEKO_PALETTE.lightBrown,
  ZHANEKO_PALETTE.brown,
];

const OBLIGATION_COLOR = ZHANEKO_CHART_PALETTE.purple;
const ORDINARY_COLOR = ZHANEKO_CHART_PALETTE.blue;

function toIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function parseDate(value: string) {
  return new Date(`${value}T00:00:00`);
}

function formatDayLabel(value: string) {
  const parsed = parseDate(value);

  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: 'short',
  }).format(parsed);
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

function getNextOpStartDate(periodStartDate: string, salaryDayOfMonth: number) {
  const periodStart = parseDate(periodStartDate);
  const normalizedSalaryDay = normalizeSalaryDayOfMonth(salaryDayOfMonth);
  const periodMonthSalary = getSalaryDateInMonth(
    periodStart.getFullYear(),
    periodStart.getMonth(),
    normalizedSalaryDay
  );

  if (periodStart <= periodMonthSalary) {
    return getSalaryDateInMonth(
      periodStart.getFullYear(),
      periodStart.getMonth() + 1,
      normalizedSalaryDay
    );
  }

  return getFirstSalaryDateAfter(periodStart, normalizedSalaryDay);
}

function getPeriodChartEndDate(
  dashboard: PeriodDashboard,
  salaryDayOfMonth: number
) {
  if (dashboard.period.status === 'closed' && dashboard.period.endDate) {
    return dashboard.period.endDate;
  }

  const nextOpStart = getNextOpStartDate(dashboard.period.startDate, salaryDayOfMonth);
  const end = new Date(nextOpStart);
  end.setDate(end.getDate() - 1);

  return toIsoDate(end);
}

function enumerateDates(startDate: string, endDate: string) {
  const dates: string[] = [];
  const cursor = parseDate(startDate);
  const end = parseDate(endDate);

  while (cursor <= end) {
    dates.push(toIsoDate(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }

  return dates;
}

function getColor(index: number, preferred?: string | null) {
  if (preferred) {
    return preferred;
  }

  return CHART_PALETTE[index % CHART_PALETTE.length];
}

function aggregateByKey(
  items: TransactionItem[],
  getKey: (item: TransactionItem) => string | null,
  getTitle: (item: TransactionItem) => string,
  getColor: (item: TransactionItem, index: number) => string
): CategoryBreakdownItem[] {
  const grouped = new Map<
    string,
    { amount: number; color: string; title: string; transactionCount: number }
  >();

  items.forEach((item, index) => {
    const key = getKey(item);

    if (!key) {
      return;
    }

    const existing = grouped.get(key);

    if (existing) {
      existing.amount += item.amount;
      existing.transactionCount += 1;
      return;
    }

    grouped.set(key, {
      amount: item.amount,
      color: getColor(item, index),
      title: getTitle(item),
      transactionCount: 1,
    });
  });

  const total = Array.from(grouped.values()).reduce((sum, item) => sum + item.amount, 0);

  return Array.from(grouped.entries())
    .map(([id, item]) => ({
      id,
      amount: item.amount,
      color: item.color,
      percentage: total > 0 ? Math.round((item.amount / total) * 1000) / 10 : 0,
      title: item.title,
      transactionCount: item.transactionCount,
    }))
    .sort((left, right) => right.amount - left.amount);
}

export function buildCategoryExpenses(transactions: TransactionItem[]) {
  return aggregateByKey(
    transactions.filter((item) => item.type === 'expense' && item.categoryId),
    (item) => item.categoryId,
    (item) => item.title,
    (item, index) => getColor(index, item.categoryColor)
  );
}

export function buildCategoryIncomes(transactions: TransactionItem[]) {
  return aggregateByKey(
    transactions.filter((item) => item.type === 'income' && item.categoryId),
    (item) => item.categoryId,
    (item) => item.title,
    (item, index) => getColor(index, item.categoryColor)
  );
}

export function buildObligationTypeBreakdown(
  transactions: TransactionItem[],
  obligations: AnalyticsObligationRow[]
): ObligationTypeBreakdownItem[] {
  const typeNameByObligationId = new Map(
    obligations.map((item) => [item.id, item.typeName || 'Обязательный платёж'])
  );
  const grouped = new Map<string, number>();

  transactions
    .filter((item) => item.type === 'expense' && item.obligationId)
    .forEach((item) => {
      const typeName =
        typeNameByObligationId.get(item.obligationId ?? '') ||
        item.obligationName ||
        'Обязательный платёж';
      grouped.set(typeName, (grouped.get(typeName) ?? 0) + item.amount);
    });

  const total = Array.from(grouped.values()).reduce((sum, amount) => sum + amount, 0);

  return Array.from(grouped.entries())
    .map(([title, amount], index) => ({
      title,
      amount,
      color: getColor(index, OBLIGATION_COLOR),
      percentage: total > 0 ? Math.round((amount / total) * 1000) / 10 : 0,
    }))
    .sort((left, right) => right.amount - left.amount);
}

type GroupedExpenseAmount = {
  amount: number;
  color: string;
  icon: string | null;
  isObligation: boolean;
  title: string;
};

function groupExpenseAmounts(transactions: TransactionItem[]) {
  const grouped = new Map<string, GroupedExpenseAmount>();
  let colorIndex = 0;

  transactions
    .filter((item) => item.type === 'expense')
    .forEach((item) => {
      let key: string;
      let title: string;
      let color: string;
      let icon: string | null = null;
      let isObligation = false;

      if (item.obligationId) {
        key = `obligation:${item.obligationId}`;
        title = item.obligationName || item.title;
        color = getColor(colorIndex++);
        isObligation = true;
      } else if (item.categoryId) {
        key = `category:${item.categoryId}`;
        title = item.title;
        color = getColor(colorIndex++, item.categoryColor);
        icon = item.categoryIcon;
      } else {
        key = `other:${item.title}`;
        title = item.title;
        color = getColor(colorIndex++);
      }

      const existing = grouped.get(key);

      if (existing) {
        existing.amount += item.amount;
        return;
      }

      grouped.set(key, {
        amount: item.amount,
        color,
        icon,
        isObligation,
        title,
      });
    });

  return grouped;
}

export const PIGGY_BANK_COLOR = '#F59E0B';
export const PIGGY_BANK_DONUT_ID = 'piggy-bank';
export const SAVINGS_GOALS_COLOR = '#2563EB';
export const SAVINGS_GOALS_DONUT_ID = 'savings-goals';

export function buildPiggyBankDonutItem(
  depositsTotal: number,
  withdrawalsTotal: number,
  totalExpenses: number
): ExpenseDonutItem | null {
  const netAmount = depositsTotal - withdrawalsTotal;

  if (netAmount <= 0) {
    return null;
  }

  return {
    id: PIGGY_BANK_DONUT_ID,
    amount: netAmount,
    color: PIGGY_BANK_COLOR,
    icon: 'archive',
    isObligation: false,
    percentage: totalExpenses > 0 ? Math.round((netAmount / totalExpenses) * 1000) / 10 : 0,
    title: 'Копилка',
  };
}

export function buildSavingsGoalsDonutItem(
  depositsTotal: number,
  withdrawalsTotal: number,
  totalExpenses: number
): ExpenseDonutItem | null {
  const netAmount = depositsTotal - withdrawalsTotal;

  if (netAmount <= 0) {
    return null;
  }

  return {
    id: SAVINGS_GOALS_DONUT_ID,
    amount: netAmount,
    color: SAVINGS_GOALS_COLOR,
    icon: 'target',
    isObligation: false,
    percentage: totalExpenses > 0 ? Math.round((netAmount / totalExpenses) * 1000) / 10 : 0,
    title: 'Накопить на',
  };
}

export function buildExpenseDonutBreakdown(
  transactions: TransactionItem[],
  totalExpenses: number,
  piggyBankDepositsTotal = 0,
  piggyBankWithdrawalsTotal = 0,
  savingsGoalsDepositsTotal = 0,
  savingsGoalsWithdrawalsTotal = 0
): ExpenseDonutItem[] {
  const grouped = groupExpenseAmounts(transactions);

  const total =
    totalExpenses > 0
      ? totalExpenses
      : Array.from(grouped.values()).reduce((sum, item) => sum + item.amount, 0);

  const items = Array.from(grouped.entries())
    .map(([id, item]) => ({
      id,
      amount: item.amount,
      color: item.color,
      icon: item.icon,
      isObligation: item.isObligation,
      title: item.title,
      percentage: total > 0 ? Math.round((item.amount / total) * 1000) / 10 : 0,
    }))
    .sort((left, right) => right.amount - left.amount);

  const piggyBankItem = buildPiggyBankDonutItem(
    piggyBankDepositsTotal,
    piggyBankWithdrawalsTotal,
    total
  );
  const savingsGoalsItem = buildSavingsGoalsDonutItem(
    savingsGoalsDepositsTotal,
    savingsGoalsWithdrawalsTotal,
    total
  );
  const extraItems = [piggyBankItem, savingsGoalsItem].filter(
    (item): item is ExpenseDonutItem => item !== null
  );

  if (!extraItems.length) {
    return items;
  }

  return [...items, ...extraItems].sort((left, right) => right.amount - left.amount);
}

export function buildExpensePeriodComparison(
  currentTransactions: TransactionItem[],
  previousTransactions: TransactionItem[],
  currentPiggyBankNet = 0,
  previousPiggyBankNet = 0
): ExpensePeriodComparisonItem[] {
  const currentGrouped = groupExpenseAmounts(currentTransactions);
  const previousGrouped = groupExpenseAmounts(previousTransactions);
  const allKeys = new Set([...currentGrouped.keys(), ...previousGrouped.keys()]);

  if (currentPiggyBankNet !== 0 || previousPiggyBankNet !== 0) {
    allKeys.add(PIGGY_BANK_DONUT_ID);
    currentGrouped.set(PIGGY_BANK_DONUT_ID, {
      amount: currentPiggyBankNet,
      color: PIGGY_BANK_COLOR,
      icon: 'archive',
      isObligation: false,
      title: 'Копилка',
    });
    previousGrouped.set(PIGGY_BANK_DONUT_ID, {
      amount: previousPiggyBankNet,
      color: PIGGY_BANK_COLOR,
      icon: 'archive',
      isObligation: false,
      title: 'Копилка',
    });
  }

  return Array.from(allKeys)
    .map((id) => {
      const current = currentGrouped.get(id);
      const previous = previousGrouped.get(id);
      const currentAmount = current?.amount ?? 0;
      const previousAmount = previous?.amount ?? 0;

      return {
        id,
        title: current?.title ?? previous?.title ?? 'Без названия',
        color: current?.color ?? previous?.color ?? CHART_PALETTE[0],
        icon: current?.icon ?? previous?.icon ?? null,
        isObligation: current?.isObligation ?? previous?.isObligation ?? false,
        currentAmount,
        previousAmount,
        maxAmount: Math.max(currentAmount, previousAmount, 1),
      };
    })
    .filter((item) => item.currentAmount > 0 || item.previousAmount > 0)
    .sort(
      (left, right) =>
        Math.max(right.currentAmount, right.previousAmount) -
        Math.max(left.currentAmount, left.previousAmount)
    );
}

export function buildDailySeries(
  transactions: TransactionItem[],
  dashboard: PeriodDashboard,
  salaryDayOfMonth: number,
  piggyBankMovements: PiggyBankMovementForChart[] = [],
  savingsGoalMovements: PiggyBankMovementForChart[] = []
): DailySeriesPoint[] {
  const endDate = getPeriodChartEndDate(dashboard, salaryDayOfMonth);
  const dates = enumerateDates(dashboard.period.startDate, endDate);

  const incomeByDate = new Map<string, number>();
  const expenseByDate = new Map<string, number>();
  const piggyBankByDate = new Map<string, number>();
  const savingsGoalsByDate = new Map<string, number>();

  transactions.forEach((item) => {
    const date = item.receivedDate?.slice(0, 10);

    if (!date) {
      return;
    }

    if (item.type === 'income') {
      incomeByDate.set(date, (incomeByDate.get(date) ?? 0) + item.amount);
      return;
    }

    expenseByDate.set(date, (expenseByDate.get(date) ?? 0) + item.amount);
  });

  piggyBankMovements.forEach((movement) => {
    const date = movement.createdAt?.slice(0, 10);

    if (!date) {
      return;
    }

    const delta = movement.movementType === 'deposit' ? movement.amount : -movement.amount;
    piggyBankByDate.set(date, (piggyBankByDate.get(date) ?? 0) + delta);
  });

  savingsGoalMovements.forEach((movement) => {
    const date = movement.createdAt?.slice(0, 10);

    if (!date) {
      return;
    }

    const delta = movement.movementType === 'deposit' ? movement.amount : -movement.amount;
    savingsGoalsByDate.set(date, (savingsGoalsByDate.get(date) ?? 0) + delta);
  });

  return dates.map((date) => {
    const transactionExpenses = expenseByDate.get(date) ?? 0;
    const piggyBankTotal = piggyBankByDate.get(date) ?? 0;
    const savingsGoalsTotal = savingsGoalsByDate.get(date) ?? 0;

    return {
      date,
      label: formatDayLabel(date),
      incomeTotal: incomeByDate.get(date) ?? 0,
      expenseTotal: transactionExpenses + piggyBankTotal + savingsGoalsTotal,
      piggyBankTotal,
      savingsGoalsTotal,
      cumulativeBalance: 0,
    };
  });
}

export function buildCumulativeSeries(
  dailySeries: DailySeriesPoint[],
  openingBalance: number
): DailySeriesPoint[] {
  let runningBalance = openingBalance;

  return dailySeries.map((point) => {
    runningBalance += point.incomeTotal - point.expenseTotal;

    return {
      ...point,
      cumulativeBalance: runningBalance,
    };
  });
}

export function buildTopTransactions(
  transactions: TransactionItem[],
  type: 'expense' | 'income',
  limit = 5
): TopTransactionItem[] {
  return transactions
    .filter((item) => item.type === type)
    .sort((left, right) => right.amount - left.amount)
    .slice(0, limit)
    .map((item) => ({
      id: item.id,
      amount: item.amount,
      date: item.receivedDate,
      title: item.title,
      type,
    }));
}

export function buildPeriodInsights(
  current: PeriodComparisonRow | null,
  previous: PeriodComparisonRow | null
): PeriodInsight[] {
  if (!current) {
    return [];
  }

  const metrics: Array<{
    getValue: (row: PeriodComparisonRow) => number;
    title: string;
  }> = [
    { title: 'Доходы', getValue: (row) => row.incomeTotal },
    { title: 'Расходы', getValue: (row) => row.totalExpenses },
    { title: 'Обычные расходы', getValue: (row) => row.ordinaryExpensesTotal },
    { title: 'Обязательные платежи', getValue: (row) => row.obligationsPaidTotal },
    { title: 'Чистый результат', getValue: (row) => row.netChange },
  ];

  return metrics.map(({ title, getValue }) => {
    const currentValue = getValue(current);
    const previousValue = previous ? getValue(previous) : null;

    if (previousValue === null || previousValue === 0) {
      return {
        title,
        currentValue,
        previousValue,
        changePercent: null,
        direction: 'flat' as const,
      };
    }

    const changePercent = Math.round(((currentValue - previousValue) / previousValue) * 1000) / 10;
    const direction =
      changePercent > 0 ? ('up' as const) : changePercent < 0 ? ('down' as const) : ('flat' as const);

    return {
      title,
      currentValue,
      previousValue,
      changePercent,
      direction,
    };
  });
}

export function getDaysInPeriod(dashboard: PeriodDashboard, salaryDayOfMonth: number) {
  const endDate = getPeriodChartEndDate(dashboard, salaryDayOfMonth);
  const start = parseDate(dashboard.period.startDate);
  const end = parseDate(endDate);

  return Math.max(1, Math.floor((end.getTime() - start.getTime()) / 86400000) + 1);
}

export function getOrdinaryVsObligation(dashboard: PeriodDashboard) {
  const total = dashboard.totalExpenses;

  if (total <= 0) {
    return {
      ordinaryAmount: 0,
      obligationAmount: 0,
      ordinaryPercentage: 0,
      obligationPercentage: 0,
    };
  }

  return {
    ordinaryAmount: dashboard.ordinaryExpensesTotal,
    obligationAmount: dashboard.obligationsPaidTotal,
    ordinaryPercentage: Math.round((dashboard.ordinaryExpensesTotal / total) * 1000) / 10,
    obligationPercentage: Math.round((dashboard.obligationsPaidTotal / total) * 1000) / 10,
  };
}

export function getSavingsRate(dashboard: PeriodDashboard) {
  if (dashboard.incomeTotal <= 0) {
    return 0;
  }

  return Math.round(((dashboard.incomeTotal - dashboard.totalExpenses) / dashboard.incomeTotal) * 1000) / 10;
}

export { CHART_PALETTE, OBLIGATION_COLOR, ORDINARY_COLOR };
