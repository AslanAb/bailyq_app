import { SavingsGoal } from '@/src/features/expenses/expenses.types';
import { ReportingPeriod } from '@/src/features/reporting-period/reporting-period.types';

export type ObligationStatus = 'unpaid' | 'partial' | 'paid' | 'overpaid';

export type HomeObligationStatus = {
  id: string;
  name: string;
  paidAmount: number;
  plannedAmount: number;
  remainingAmount: number;
  status: ObligationStatus;
  typeName: string;
};

export type HomeDashboard = {
  activeReportingPeriod: ReportingPeriod | null;
  avatarLetter: string;
  avatarPath: string | null;
  currentBalance: number;
  daysInPeriod: number | null;
  daysUntilNextSalary: number | null;
  freeMoney: number;
  hasActivePeriod: boolean;
  incomeTotal: number;
  nickname: string;
  nextDaysSpendable: number;
  nextSalaryDateLabel: string | null;
  openingBalance: number;
  obligations: HomeObligationStatus[];
  obligationsPaidTotal: number;
  obligationsPlannedTotal: number;
  obligationsRemainingTotal: number;
  ordinaryExpensesTotal: number;
  piggyBankBalance: number;
  piggyBankDepositsTotal: number;
  piggyBankWithdrawalsTotal: number;
  salaryDayOfMonth: number;
  savingsGoals: SavingsGoal[];
  savingsGoalsDepositsTotal: number;
  savingsGoalsWithdrawalsTotal: number;
  todayOrdinaryExpensesTotal: number;
  todaySpendable: number;
};
