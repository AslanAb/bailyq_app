import {
  AnalyticsObligationRow,
  ExpensePeriodComparisonResult,
  PiggyBankMovementForChart,
  PeriodAnalytics,
  PeriodComparisonRow,
  PeriodDashboard,
  ReportingPeriodListItem,
} from '@/src/features/analytics/analytics.types';
import {
  buildCategoryExpenses,
  buildCategoryIncomes,
  buildCumulativeSeries,
  buildDailySeries,
  buildExpenseDonutBreakdown,
  buildExpensePeriodComparison,
  buildObligationTypeBreakdown,
  buildPeriodInsights,
  buildTopTransactions,
  getDaysInPeriod,
  getOrdinaryVsObligation,
  getSavingsRate,
} from '@/src/features/analytics/analytics.utils';
import { normalizeSalaryDayOfMonth } from '@/src/features/profile/profile.constants';
import { ReportingPeriod } from '@/src/features/reporting-period/reporting-period.types';
import { TransactionItem } from '@/src/features/transactions/transactions.types';
import { getAuthedUser } from '@/src/lib/authed-user';
import { getTodayLocalDateIso } from '@/src/lib/local-date';
import { isValidPeriodId } from '@/src/lib/period-id';
import { supabase } from '@/src/lib/supabase';

type ReportingPeriodRow = {
  end_date: string | null;
  id: string;
  start_date: string;
  status: string;
  title: string;
};

type PeriodDashboardRow = {
  current_balance: number | string | null;
  free_money: number | string | null;
  income_total: number | string | null;
  obligations_paid_total: number | string | null;
  obligations_planned_total: number | string | null;
  obligations_remaining_total: number | string | null;
  opening_balance: number | string | null;
  ordinary_expenses_total: number | string | null;
  piggy_bank_balance: number | string | null;
  piggy_bank_deposits_total: number | string | null;
  piggy_bank_withdrawals_total: number | string | null;
  savings_goals_deposits_total: number | string | null;
  savings_goals_withdrawals_total: number | string | null;
  period_end_date: string | null;
  period_id: string;
  period_start_date: string;
  period_status: string;
  period_title: string;
  today_ordinary_expenses_total: number | string | null;
};

type ObligationStatusRow = {
  obligation_id: string;
  obligation_name: string;
  obligation_type_name: string;
  paid_amount: number | string | null;
  planned_amount: number | string | null;
  remaining_amount: number | string | null;
  status: string;
};

type PeriodComparisonRowDb = {
  income_total: number | string | null;
  net_change: number | string | null;
  obligations_paid_total: number | string | null;
  ordinary_expenses_total: number | string | null;
  period_end_date: string | null;
  period_id: string;
  period_start_date: string;
  period_status: string;
  period_title: string;
  savings_rate: number | string | null;
  total_expenses: number | string | null;
};

type TransactionRow = {
  amount: number | string | null;
  category: {
    color: string | null;
    icon: string | null;
    id: string;
    name: string | null;
    slug: string | null;
  } | {
    color: string | null;
    icon: string | null;
    id: string;
    name: string | null;
    slug: string | null;
  }[] | null;
  category_id: string | null;
  comment: string | null;
  created_at: string | null;
  id: string;
  obligation: { id: string; name: string | null } | { id: string; name: string | null }[] | null;
  obligation_id: string | null;
  period_id: string | null;
  title: string | null;
  transaction_date: string | null;
  type: 'expense' | 'income';
  user_id: string;
};

const transactionSelect =
  'id, type, amount, transaction_date, created_at, category_id, period_id, obligation_id, title, comment, user_id, category:categories(id, name, slug, icon, color, sort_order, is_active, level, parent_id, user_id), obligation:obligations(id, name)';

function toNumber(value: number | string | null | undefined) {
  if (typeof value === 'number') {
    return value;
  }

  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  return 0;
}

function mapReportingPeriod(row: ReportingPeriodRow): ReportingPeriod {
  return {
    endDate: row.end_date,
    id: row.id,
    startDate: row.start_date,
    status: row.status === 'closed' ? 'closed' : 'active',
    title: row.title,
  };
}

function mapTransactionRow(item: TransactionRow): TransactionItem {
  const joinedCategory = Array.isArray(item.category) ? item.category[0] : item.category;
  const joinedObligation = Array.isArray(item.obligation) ? item.obligation[0] : item.obligation;
  const defaultTitle = item.type === 'income' ? 'Доход' : 'Расход';

  return {
    id: item.id,
    type: item.type,
    amount: toNumber(item.amount),
    categoryId: item.category_id ?? null,
    categoryColor: joinedCategory?.color ?? null,
    categoryIcon: joinedCategory?.icon ?? null,
    categorySlug: joinedCategory?.slug ?? null,
    comment: item.comment ?? null,
    obligationId: item.obligation_id ?? null,
    obligationName: joinedObligation?.name?.trim() || null,
    periodId: item.period_id ?? null,
    receivedDate: item.transaction_date ?? item.created_at,
    title:
      joinedObligation?.name?.trim() ||
      joinedCategory?.name?.trim() ||
      item.title?.trim() ||
      defaultTitle,
  };
}

function mapObligationStatus(row: ObligationStatusRow): AnalyticsObligationRow {
  const status = row.status as AnalyticsObligationRow['status'];

  return {
    id: row.obligation_id,
    name: row.obligation_name,
    paidAmount: toNumber(row.paid_amount),
    plannedAmount: toNumber(row.planned_amount),
    remainingAmount: toNumber(row.remaining_amount),
    status:
      status === 'unpaid' ||
      status === 'partial' ||
      status === 'paid' ||
      status === 'overpaid'
        ? status
        : 'unpaid',
    typeName: row.obligation_type_name,
  };
}

function sumSavingsGoalMovements(movements: PiggyBankMovementForChart[]) {
  return movements.reduce(
    (totals, movement) => {
      if (movement.movementType === 'deposit') {
        totals.deposits += movement.amount;
      } else {
        totals.withdrawals += movement.amount;
      }

      return totals;
    },
    { deposits: 0, withdrawals: 0 }
  );
}

function patchDashboardSavingsGoalsFromMovements(
  dashboard: PeriodDashboard,
  movements: PiggyBankMovementForChart[]
): PeriodDashboard {
  const { deposits: savingsGoalsDepositsTotal, withdrawals: savingsGoalsWithdrawalsTotal } =
    sumSavingsGoalMovements(movements);
  const savingsGoalsNetExpenseTotal =
    savingsGoalsDepositsTotal - savingsGoalsWithdrawalsTotal;

  return {
    ...dashboard,
    savingsGoalsDepositsTotal,
    savingsGoalsWithdrawalsTotal,
    savingsGoalsNetExpenseTotal,
    totalExpenses:
      dashboard.ordinaryExpensesTotal +
      dashboard.obligationsPaidTotal +
      dashboard.piggyBankNetExpenseTotal +
      savingsGoalsNetExpenseTotal,
  };
}

function mapPeriodDashboard(row: PeriodDashboardRow): PeriodDashboard {
  const period = mapReportingPeriod({
    id: row.period_id,
    title: row.period_title,
    start_date: row.period_start_date,
    end_date: row.period_end_date,
    status: row.period_status,
  });
  const ordinaryExpensesTotal = toNumber(row.ordinary_expenses_total);
  const obligationsPaidTotal = toNumber(row.obligations_paid_total);
  const piggyBankDepositsTotal = toNumber(row.piggy_bank_deposits_total);
  const piggyBankWithdrawalsTotal = toNumber(row.piggy_bank_withdrawals_total);
  const piggyBankNetExpenseTotal = piggyBankDepositsTotal - piggyBankWithdrawalsTotal;
  const savingsGoalsDepositsTotal = toNumber(row.savings_goals_deposits_total);
  const savingsGoalsWithdrawalsTotal = toNumber(row.savings_goals_withdrawals_total);
  const savingsGoalsNetExpenseTotal =
    savingsGoalsDepositsTotal - savingsGoalsWithdrawalsTotal;

  return {
    period,
    openingBalance: toNumber(row.opening_balance),
    currentBalance: toNumber(row.current_balance),
    incomeTotal: toNumber(row.income_total),
    ordinaryExpensesTotal,
    todayOrdinaryExpensesTotal: toNumber(row.today_ordinary_expenses_total),
    obligationsPlannedTotal: toNumber(row.obligations_planned_total),
    obligationsPaidTotal,
    obligationsRemainingTotal: toNumber(row.obligations_remaining_total),
    freeMoney: toNumber(row.free_money),
    piggyBankBalance: toNumber(row.piggy_bank_balance),
    piggyBankDepositsTotal,
    piggyBankWithdrawalsTotal,
    piggyBankNetExpenseTotal,
    savingsGoalsDepositsTotal,
    savingsGoalsWithdrawalsTotal,
    savingsGoalsNetExpenseTotal,
    totalExpenses:
      ordinaryExpensesTotal +
      obligationsPaidTotal +
      piggyBankNetExpenseTotal +
      savingsGoalsNetExpenseTotal,
  };
}

function mapPeriodComparison(row: PeriodComparisonRowDb): PeriodComparisonRow {
  return {
    id: row.period_id,
    periodTitle: row.period_title,
    periodStartDate: row.period_start_date,
    periodEndDate: row.period_end_date,
    periodStatus: row.period_status === 'closed' ? 'closed' : 'active',
    incomeTotal: toNumber(row.income_total),
    ordinaryExpensesTotal: toNumber(row.ordinary_expenses_total),
    obligationsPaidTotal: toNumber(row.obligations_paid_total),
    totalExpenses: toNumber(row.total_expenses),
    netChange: toNumber(row.net_change),
    savingsRate: toNumber(row.savings_rate),
  };
}

export async function listReportingPeriods(limit = 24): Promise<ReportingPeriodListItem[]> {
  const { data, error } = await supabase.rpc('list_reporting_periods', {
    p_limit: limit,
  });

  if (error) {
    throw error;
  }

  return ((data ?? []) as ReportingPeriodRow[]).map(mapReportingPeriod);
}

export async function getPeriodsComparison(limit = 12): Promise<PeriodComparisonRow[]> {
  const { data, error } = await supabase.rpc('get_periods_comparison', {
    p_limit: limit,
  });

  if (error) {
    throw error;
  }

  return ((data ?? []) as PeriodComparisonRowDb[]).map(mapPeriodComparison);
}

async function getPeriodDashboard(periodId: string): Promise<PeriodDashboard | null> {
  if (!isValidPeriodId(periodId)) {
    return null;
  }

  const { data, error } = await supabase
    .rpc('get_period_dashboard', {
      p_period_id: periodId,
      p_local_date: getTodayLocalDateIso(),
    })
    .maybeSingle<PeriodDashboardRow>();

  if (error) {
    throw error;
  }

  return data ? mapPeriodDashboard(data) : null;
}

async function getPeriodObligations(periodId: string): Promise<AnalyticsObligationRow[]> {
  if (!isValidPeriodId(periodId)) {
    return [];
  }

  const { data, error } = await supabase.rpc('get_period_obligation_status', {
    p_period_id: periodId,
  });

  if (error) {
    throw error;
  }

  return ((data ?? []) as ObligationStatusRow[]).map(mapObligationStatus);
}

async function getTransactionsForPeriod(
  periodId: string,
  userId?: string
): Promise<TransactionItem[]> {
  if (!isValidPeriodId(periodId)) {
    return [];
  }

  const resolvedUserId = userId ?? (await getAuthedUser()).id;
  const { data, error } = await supabase
    .from('transactions')
    .select(transactionSelect)
    .eq('user_id', resolvedUserId)
    .eq('period_id', periodId)
    .order('transaction_date', { ascending: true })
    .order('created_at', { ascending: true })
    .returns<TransactionRow[]>();

  if (error) {
    throw error;
  }

  return (data ?? []).map(mapTransactionRow);
}

type PiggyBankMovementRow = {
  amount: number | string | null;
  created_at: string | null;
  movement_type: string | null;
};

async function getPiggyBankMovementsForPeriod(
  periodId: string,
  userId: string
): Promise<PiggyBankMovementForChart[]> {
  if (!isValidPeriodId(periodId)) {
    return [];
  }

  const { data, error } = await supabase
    .from('piggy_bank_movements')
    .select('amount, movement_type, created_at')
    .eq('user_id', userId)
    .eq('period_id', periodId)
    .order('created_at', { ascending: true })
    .returns<PiggyBankMovementRow[]>();

  if (error) {
    throw error;
  }

  return (data ?? []).map((row) => ({
    amount: toNumber(row.amount),
    createdAt: row.created_at,
    movementType: row.movement_type === 'withdrawal' ? 'withdrawal' : 'deposit',
  }));
}

async function getSavingsGoalMovementsForPeriod(
  periodId: string,
  userId: string
): Promise<PiggyBankMovementForChart[]> {
  if (!isValidPeriodId(periodId)) {
    return [];
  }

  const { data, error } = await supabase
    .from('savings_goal_movements')
    .select('amount, movement_type, created_at, savings_goals!inner(is_active)')
    .eq('user_id', userId)
    .eq('period_id', periodId)
    .eq('savings_goals.is_active', true)
    .order('created_at', { ascending: true })
    .returns<PiggyBankMovementRow[]>();

  if (error) {
    throw error;
  }

  return (data ?? []).map((row) => ({
    amount: toNumber(row.amount),
    createdAt: row.created_at,
    movementType: row.movement_type === 'withdrawal' ? 'withdrawal' : 'deposit',
  }));
}

function getPeriodDisplayTitle(period: ReportingPeriodListItem) {
  return period.title;
}

export async function getExpensePeriodComparison(
  basePeriodId: string,
  comparePeriodId: string
): Promise<ExpensePeriodComparisonResult> {
  if (
    !isValidPeriodId(basePeriodId) ||
    !isValidPeriodId(comparePeriodId) ||
    basePeriodId === comparePeriodId
  ) {
    return {
      basePeriodTitle: null,
      comparePeriodTitle: null,
      items: [],
    };
  }

  const user = await getAuthedUser();
  const [baseTransactions, compareTransactions, baseDashboard, compareDashboard, periods] =
    await Promise.all([
      getTransactionsForPeriod(basePeriodId, user.id),
      getTransactionsForPeriod(comparePeriodId, user.id),
      getPeriodDashboard(basePeriodId),
      getPeriodDashboard(comparePeriodId),
      listReportingPeriods(24),
    ]);

  const basePeriod = periods.find((item) => item.id === basePeriodId) ?? null;
  const comparePeriod = periods.find((item) => item.id === comparePeriodId) ?? null;

  return {
    basePeriodTitle: basePeriod ? getPeriodDisplayTitle(basePeriod) : null,
    comparePeriodTitle: comparePeriod ? getPeriodDisplayTitle(comparePeriod) : null,
    items: buildExpensePeriodComparison(
      compareTransactions,
      baseTransactions,
      compareDashboard?.piggyBankNetExpenseTotal ?? 0,
      baseDashboard?.piggyBankNetExpenseTotal ?? 0
    ),
  };
}

export async function getPeriodAnalytics(periodId: string): Promise<PeriodAnalytics | null> {
  if (!isValidPeriodId(periodId)) {
    return null;
  }

  const user = await getAuthedUser();
  const [dashboard, comparison, financialSettingsResponse] = await Promise.all([
    getPeriodDashboard(periodId),
    getPeriodsComparison(12),
    supabase
      .from('financial_settings')
      .select('salary_day_of_month')
      .eq('user_id', user.id)
      .maybeSingle<{ salary_day_of_month: number | null }>(),
  ]);

  if (financialSettingsResponse.error) {
    throw financialSettingsResponse.error;
  }

  if (!dashboard) {
    return null;
  }

  const currentIndex = comparison.findIndex((item) => item.id === periodId);
  const previousComparison = currentIndex >= 0 ? comparison[currentIndex + 1] ?? null : null;

  const [transactions, obligations, piggyBankMovements, savingsGoalMovements] = await Promise.all([
    getTransactionsForPeriod(periodId, user.id),
    getPeriodObligations(periodId),
    getPiggyBankMovementsForPeriod(periodId, user.id),
    getSavingsGoalMovementsForPeriod(periodId, user.id),
  ]);

  const patchedDashboard = patchDashboardSavingsGoalsFromMovements(
    dashboard,
    savingsGoalMovements
  );

  const salaryDayOfMonth = normalizeSalaryDayOfMonth(
    financialSettingsResponse.data?.salary_day_of_month
  );
  const categoryExpenses = buildCategoryExpenses(transactions);
  const categoryIncomes = buildCategoryIncomes(transactions);
  const dailySeries = buildDailySeries(
    transactions,
    patchedDashboard,
    salaryDayOfMonth,
    piggyBankMovements,
    savingsGoalMovements
  );
  const cumulativeSeries = buildCumulativeSeries(dailySeries, patchedDashboard.openingBalance);
  const obligationExpensesTotal = patchedDashboard.obligationsPaidTotal;
  const expenseDonutBreakdown = buildExpenseDonutBreakdown(
    transactions,
    patchedDashboard.totalExpenses,
    patchedDashboard.piggyBankDepositsTotal,
    patchedDashboard.piggyBankWithdrawalsTotal,
    patchedDashboard.savingsGoalsDepositsTotal,
    patchedDashboard.savingsGoalsWithdrawalsTotal
  );
  const currentComparison = comparison.find((item) => item.id === periodId) ?? null;

  return {
    dashboard: patchedDashboard,
    transactions,
    obligations,
    categoryExpenses,
    categoryIncomes,
    dailySeries,
    cumulativeSeries,
    obligationExpensesTotal,
    obligationTypeBreakdown: buildObligationTypeBreakdown(transactions, obligations),
    expenseDonutBreakdown,
    topExpenses: buildTopTransactions(transactions, 'expense'),
    topIncomes: buildTopTransactions(transactions, 'income'),
    averageDailyExpense:
      patchedDashboard.ordinaryExpensesTotal / getDaysInPeriod(patchedDashboard, salaryDayOfMonth),
    daysInPeriod: getDaysInPeriod(patchedDashboard, salaryDayOfMonth),
    savingsRate: getSavingsRate(patchedDashboard),
    ordinaryVsObligation: getOrdinaryVsObligation(patchedDashboard),
    periodInsights: buildPeriodInsights(currentComparison, previousComparison),
  };
}
