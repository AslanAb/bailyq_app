import { ReportingPeriod } from '@/src/features/reporting-period/reporting-period.types';

export type HomeDashboard = {
  activeReportingPeriod: ReportingPeriod | null;
  avatarLetter: string;
  avatarPath: string | null;
  currentBalance: number;
  daysUntilSalary: number | null;
  freeMoney: number;
  kaspiRedTotal: number;
  mandatoryExpensesTotal: number;
  nickname: string;
  plannedSalaryDate: string | null;
  safetyBuffer: number;
  debtObligationsTotal: number;
  todaySpendable: number;
};
