import { HomeDashboard } from '@/src/features/home/home.types';
import { formatCurrency } from '@/src/lib/formatters';

export type BalanceBreakdownLine = {
  key:
    | 'opening'
    | 'income'
    | 'ordinaryExpenses'
    | 'obligationsPaid'
    | 'piggyDeposits'
    | 'piggyWithdrawals'
    | 'savingsDeposits'
    | 'savingsWithdrawals';
  label: string;
  amount: number;
  operator: 'plus' | 'minus';
};

export type BalanceBreakdown = {
  lines: BalanceBreakdownLine[];
  currentBalance: number;
};

function normalizePositiveAmount(value: number) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.max(0, Math.round(value));
}

function getActiveSavingsGoalsSavedTotal(data: HomeDashboard) {
  return data.savingsGoals
    .filter((goal) => goal.isActive)
    .reduce((total, goal) => total + Math.max(goal.savedAmount, 0), 0);
}

function hasActiveSavingsGoals(data: HomeDashboard) {
  return data.savingsGoals.some((goal) => goal.isActive);
}

function hasSavingsGoalsActivity(data: HomeDashboard) {
  return hasActiveSavingsGoals(data) || getActiveSavingsGoalsSavedTotal(data) > 0;
}

function buildOptionalLine(
  line: BalanceBreakdownLine,
  options?: {
    includeWhenZero?: boolean;
    visible?: boolean;
  }
): BalanceBreakdownLine[] {
  if (options?.visible === false) {
    return [];
  }

  const amount = normalizePositiveAmount(line.amount);

  if (!options?.includeWhenZero && amount <= 0) {
    return [];
  }

  return [{ ...line, amount }];
}

export function getBalanceBreakdown(data: HomeDashboard): BalanceBreakdown {
  const showSavingsLines = hasSavingsGoalsActivity(data);
  const savingsDeposits = normalizePositiveAmount(data.savingsGoalsDepositsTotal);
  const savingsWithdrawals = normalizePositiveAmount(data.savingsGoalsWithdrawalsTotal);

  const lines: BalanceBreakdownLine[] = [
    {
      key: 'opening',
      label: 'Входящий остаток',
      amount: data.openingBalance,
      operator: 'plus',
    },
    {
      key: 'income',
      label: 'Доходы за период',
      amount: data.incomeTotal,
      operator: 'plus',
    },
    ...buildOptionalLine({
      key: 'ordinaryExpenses',
      label: 'Обычные расходы',
      amount: data.ordinaryExpensesTotal,
      operator: 'minus',
    }),
    ...buildOptionalLine({
      key: 'obligationsPaid',
      label: 'Обязательные платежи',
      amount: data.obligationsPaidTotal,
      operator: 'minus',
    }),
    ...buildOptionalLine({
      key: 'piggyDeposits',
      label: 'Положили в копилку',
      amount: data.piggyBankDepositsTotal,
      operator: 'minus',
    }),
    ...buildOptionalLine({
      key: 'piggyWithdrawals',
      label: 'Сняли из копилки',
      amount: data.piggyBankWithdrawalsTotal,
      operator: 'plus',
    }),
    ...buildOptionalLine({
      key: 'savingsDeposits',
      label: 'Отложили на цели',
      amount: savingsDeposits,
      operator: 'minus',
    }, { visible: showSavingsLines && savingsDeposits > 0 }),
    ...buildOptionalLine({
      key: 'savingsWithdrawals',
      label: 'Вернули с целей',
      amount: savingsWithdrawals,
      operator: 'plus',
    }, { visible: showSavingsLines && savingsWithdrawals > 0 }),
  ];

  return {
    currentBalance: data.currentBalance,
    lines,
  };
}

export function formatBalanceFormula(breakdown: BalanceBreakdown) {
  if (!breakdown.lines.length) {
    return formatCurrency(breakdown.currentBalance);
  }

  return breakdown.lines
    .map((line, index) => {
      const formattedAmount = formatCurrency(line.amount);

      if (index === 0) {
        return formattedAmount;
      }

      return `${line.operator === 'minus' ? '−' : '+'} ${formattedAmount}`;
    })
    .concat(`= ${formatCurrency(breakdown.currentBalance)}`)
    .join(' ');
}
