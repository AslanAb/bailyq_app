import { HomeDashboard } from '@/src/features/home/home.types';
import { formatCurrency } from '@/src/lib/formatters';

export type TodaySpendableBreakdownLine = {
  key:
    | 'freeMoney'
    | 'todayExpensesAdd'
    | 'startOfDay'
    | 'dailyLimit'
    | 'todayExpensesSub';
  label: string;
  amount: number;
  operator: 'base' | 'plus' | 'subtotal' | 'divide' | 'minus';
  detail?: string;
};

export type TodaySpendableBreakdown = {
  daysUntilNextSalary: number;
  isCappedByFreeMoney: boolean;
  lines: TodaySpendableBreakdownLine[];
  nextDaysSpendable: number;
  todaySpendable: number;
};

function normalizeAmount(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.max(0, Math.round(value));
}

export function getTodaySpendableBreakdown(data: HomeDashboard): TodaySpendableBreakdown {
  const daysUntilNextSalary = Math.max(0, data.daysUntilNextSalary ?? 0);
  const effectiveDaysUntilSalary = daysUntilNextSalary <= 0 ? 1 : daysUntilNextSalary;
  const todayOrdinaryExpensesTotal = normalizeAmount(data.todayOrdinaryExpensesTotal);
  const freeMoney = normalizeAmount(data.freeMoney);
  const startOfDayFreeMoney = freeMoney + todayOrdinaryExpensesTotal;
  const baseTodayLimit = Math.max(
    0,
    Math.floor(startOfDayFreeMoney / effectiveDaysUntilSalary)
  );
  const uncappedTodaySpendable = Math.max(0, baseTodayLimit - todayOrdinaryExpensesTotal);
  const todaySpendable = Math.min(freeMoney, uncappedTodaySpendable);

  const daysDetail =
    daysUntilNextSalary === 0
      ? '0 дн. до зарплаты — дата наступила, обновите при поступлении'
      : `${daysUntilNextSalary} дн. до зарплаты`;

  const lines: TodaySpendableBreakdownLine[] = [
    {
      key: 'freeMoney',
      label: 'Свободные деньги',
      amount: freeMoney,
      operator: 'base',
    },
  ];

  if (todayOrdinaryExpensesTotal > 0) {
    lines.push({
      key: 'todayExpensesAdd',
      label: 'Потрачено сегодня',
      amount: todayOrdinaryExpensesTotal,
      operator: 'plus',
    });
  }

  lines.push({
    key: 'startOfDay',
    label: 'На начало дня',
    amount: startOfDayFreeMoney,
    operator: 'subtotal',
  });

  lines.push({
    key: 'dailyLimit',
    label: 'Лимит на день',
    amount: baseTodayLimit,
    operator: 'divide',
    detail: daysDetail,
  });

  if (todayOrdinaryExpensesTotal > 0) {
    lines.push({
      key: 'todayExpensesSub',
      label: 'Потрачено сегодня',
      amount: todayOrdinaryExpensesTotal,
      operator: 'minus',
    });
  }

  return {
    daysUntilNextSalary,
    isCappedByFreeMoney: todaySpendable < uncappedTodaySpendable,
    lines,
    nextDaysSpendable: data.nextDaysSpendable,
    todaySpendable: data.todaySpendable,
  };
}

export function formatTodaySpendableFormula(breakdown: TodaySpendableBreakdown) {
  const startOfDay = breakdown.lines.find((line) => line.key === 'startOfDay')?.amount ?? 0;
  const dailyLimit = breakdown.lines.find((line) => line.key === 'dailyLimit')?.amount ?? 0;
  const todayExpenses =
    breakdown.lines.find((line) => line.key === 'todayExpensesSub')?.amount ?? 0;

  if (breakdown.daysUntilNextSalary === 0) {
    if (todayExpenses > 0) {
      return `${formatCurrency(startOfDay)} − ${formatCurrency(todayExpenses)} = ${formatCurrency(breakdown.todaySpendable)}`;
    }

    return `${formatCurrency(startOfDay)} = ${formatCurrency(breakdown.todaySpendable)}`;
  }

  if (todayExpenses > 0) {
    return `${formatCurrency(startOfDay)} ÷ ${breakdown.daysUntilNextSalary} = ${formatCurrency(dailyLimit)} − ${formatCurrency(todayExpenses)} = ${formatCurrency(breakdown.todaySpendable)}`;
  }

  return `${formatCurrency(startOfDay)} ÷ ${breakdown.daysUntilNextSalary} = ${formatCurrency(dailyLimit)} = ${formatCurrency(breakdown.todaySpendable)}`;
}
