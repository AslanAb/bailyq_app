import { ReportingPeriod } from '@/src/features/reporting-period/reporting-period.types';
import { TransactionItem } from '@/src/features/transactions/transactions.types';

export type AnalyticsObligationStatus = 'unpaid' | 'partial' | 'paid' | 'overpaid';

export type AnalyticsObligationRow = {
  id: string;
  name: string;
  paidAmount: number;
  plannedAmount: number;
  remainingAmount: number;
  status: AnalyticsObligationStatus;
  typeName: string;
};

export type PeriodDashboard = {
  currentBalance: number;
  freeMoney: number;
  incomeTotal: number;
  obligationsPaidTotal: number;
  obligationsPlannedTotal: number;
  obligationsRemainingTotal: number;
  openingBalance: number;
  ordinaryExpensesTotal: number;
  period: ReportingPeriod;
  piggyBankBalance: number;
  piggyBankDepositsTotal: number;
  piggyBankNetExpenseTotal: number;
  piggyBankWithdrawalsTotal: number;
  savingsGoalsDepositsTotal: number;
  savingsGoalsNetExpenseTotal: number;
  savingsGoalsWithdrawalsTotal: number;
  todayOrdinaryExpensesTotal: number;
  totalExpenses: number;
};

export type PeriodComparisonRow = {
  id: string;
  incomeTotal: number;
  netChange: number;
  obligationsPaidTotal: number;
  ordinaryExpensesTotal: number;
  periodEndDate: string | null;
  periodStartDate: string;
  periodStatus: 'active' | 'closed';
  periodTitle: string;
  savingsRate: number;
  totalExpenses: number;
};

export type CategoryBreakdownItem = {
  amount: number;
  color: string;
  id: string;
  percentage: number;
  title: string;
  transactionCount: number;
};

export type DailySeriesPoint = {
  cumulativeBalance: number;
  date: string;
  expenseTotal: number;
  incomeTotal: number;
  label: string;
  piggyBankTotal: number;
  savingsGoalsTotal: number;
};

export type PiggyBankMovementForChart = {
  amount: number;
  createdAt: string | null;
  movementType: 'deposit' | 'withdrawal';
};

export type ExpenseDonutItem = {
  amount: number;
  color: string;
  icon: string | null;
  id: string;
  isObligation: boolean;
  percentage: number;
  title: string;
};

export type ExpensePeriodComparisonItem = {
  color: string;
  currentAmount: number;
  icon: string | null;
  id: string;
  isObligation: boolean;
  maxAmount: number;
  previousAmount: number;
  title: string;
};

export type PeriodInsight = {
  changePercent: number | null;
  currentValue: number;
  direction: 'down' | 'flat' | 'up';
  previousValue: number | null;
  title: string;
};

export type TopTransactionItem = {
  amount: number;
  date: string | null;
  id: string;
  title: string;
  type: 'expense' | 'income';
};

export type ObligationTypeBreakdownItem = {
  amount: number;
  color: string;
  percentage: number;
  title: string;
};

export type PeriodAnalytics = {
  averageDailyExpense: number;
  categoryExpenses: CategoryBreakdownItem[];
  categoryIncomes: CategoryBreakdownItem[];
  cumulativeSeries: DailySeriesPoint[];
  dailySeries: DailySeriesPoint[];
  dashboard: PeriodDashboard;
  daysInPeriod: number;
  obligationExpensesTotal: number;
  obligationTypeBreakdown: ObligationTypeBreakdownItem[];
  obligations: AnalyticsObligationRow[];
  ordinaryVsObligation: {
    obligationAmount: number;
    obligationPercentage: number;
    ordinaryAmount: number;
    ordinaryPercentage: number;
  };
  periodInsights: PeriodInsight[];
  savingsRate: number;
  topExpenses: TopTransactionItem[];
  topIncomes: TopTransactionItem[];
  transactions: TransactionItem[];
  expenseDonutBreakdown: ExpenseDonutItem[];
};

export type ExpensePeriodComparisonResult = {
  basePeriodTitle: string | null;
  comparePeriodTitle: string | null;
  items: ExpensePeriodComparisonItem[];
};

export type ReportingPeriodListItem = ReportingPeriod;
