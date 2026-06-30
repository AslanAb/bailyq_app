import { HomeDashboard } from '@/src/features/home/home.types';

export type FreeMoneyBreakdownLine = {
  key: 'balance' | 'obligations' | 'piggyBank' | 'savingsGoals';
  label: string;
  amount: number;
  operator?: 'plus' | 'minus';
  tone?: 'neutral' | 'deduction' | 'result';
};

export type FreeMoneyBreakdown = {
  lines: FreeMoneyBreakdownLine[];
  freeMoney: number;
};

function getSavingsGoalsSavedTotal(data: HomeDashboard) {
  return data.savingsGoals
    .filter((goal) => goal.isActive)
    .reduce((total, goal) => total + Math.max(goal.savedAmount, 0), 0);
}

export function getFreeMoneyBreakdown(data: HomeDashboard): FreeMoneyBreakdown {
  const obligationsRemaining = data.obligationsRemainingTotal;
  const piggyBank = Math.max(data.piggyBankBalance, 0);
  const savingsGoals = getSavingsGoalsSavedTotal(data);

  return {
    freeMoney: data.freeMoney,
    lines: [
      {
        key: 'balance',
        label: 'Баланс периода',
        amount: data.currentBalance,
        operator: 'plus',
        tone: 'neutral',
      },
      {
        key: 'obligations',
        label: 'Незакрытые обязательства',
        amount: obligationsRemaining,
        operator: 'minus',
        tone: 'deduction',
      },
      {
        key: 'piggyBank',
        label: 'В копилке',
        amount: piggyBank,
        operator: 'minus',
        tone: 'deduction',
      },
      {
        key: 'savingsGoals',
        label: 'На целях накопления',
        amount: savingsGoals,
        operator: 'minus',
        tone: 'deduction',
      },
    ],
  };
}
