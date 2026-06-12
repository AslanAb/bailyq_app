import {
  HomeDashboard,
  HomeObligationStatus,
  ObligationStatus,
} from '@/src/features/home/home.types';
import { normalizeSalaryDayOfMonth } from '@/src/features/profile/profile.constants';
import { listSavingsGoals } from '@/src/features/expenses/expenses.repository';
import { ReportingPeriod } from '@/src/features/reporting-period/reporting-period.types';
import { getAuthedUser } from '@/src/lib/authed-user';
import { supabase } from '@/src/lib/supabase';

type ProfileRow = {
  avatar_path: string | null;
  nickname: string | null;
};

type FinancialSettingsRow = {
  salary_day_of_month: number | null;
};

type ReportingPeriodRow = {
  end_date: string | null;
  id: string;
  start_date: string;
  status: string;
  title: string;
};

type ActivePeriodDashboardRow = {
  current_balance: number | string | null;
  free_money: number | string | null;
  income_total: number | string | null;
  opening_balance: number | string | null;
  obligations_paid_total: number | string | null;
  obligations_planned_total: number | string | null;
  obligations_remaining_total: number | string | null;
  ordinary_expenses_total: number | string | null;
  piggy_bank_balance: number | string | null;
  piggy_bank_deposits_total: number | string | null;
  piggy_bank_withdrawals_total: number | string | null;
  savings_goals_deposits_total: number | string | null;
  savings_goals_withdrawals_total: number | string | null;
  period_id: string | null;
  period_start_date: string | null;
  period_title: string | null;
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

function getAvatarLetter(nickname: string | null) {
  if (!nickname) {
    return 'A';
  }

  return nickname.trim().charAt(0).toUpperCase() || 'A';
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

function mapObligationStatus(row: ObligationStatusRow): HomeObligationStatus {
  const status = row.status as ObligationStatus;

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

function getNextSalaryDate(
  salaryDayOfMonth: number,
  fromDate = new Date(),
  periodStartDate?: string
) {
  const today = new Date(fromDate);
  today.setHours(0, 0, 0, 0);

  let candidate: Date;

  if (periodStartDate) {
    const periodStart = new Date(`${periodStartDate}T00:00:00`);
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

function formatSalaryDateLabel(date: Date) {
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
  }).format(date);
}

function getDaysUntilNextSalary(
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

function getPeriodDayMetrics(startDate: string, salaryDayOfMonth: number) {
  const start = new Date(`${startDate}T00:00:00`);
  const today = new Date();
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

function getSpendableLimits(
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
  const todaySpendable = Math.max(0, Math.min(freeMoney, baseTodayLimit - todayOrdinaryExpensesTotal));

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

function buildEmptyDashboard(
  profile: ProfileRow | null,
  financialSettings: FinancialSettingsRow | null,
  activeReportingPeriod: ReportingPeriod | null
): HomeDashboard {
  const salaryDayOfMonth = normalizeSalaryDayOfMonth(financialSettings?.salary_day_of_month);

  return {
    activeReportingPeriod,
    avatarLetter: getAvatarLetter(profile?.nickname ?? null),
    avatarPath: profile?.avatar_path ?? null,
    currentBalance: 0,
    daysInPeriod: null,
    daysUntilNextSalary: null,
    freeMoney: 0,
    hasActivePeriod: !!activeReportingPeriod,
    incomeTotal: 0,
    nickname: profile?.nickname?.trim() || 'Пользователь',
    nextDaysSpendable: 0,
    nextSalaryDateLabel: null,
    openingBalance: 0,
    obligations: [],
    obligationsPaidTotal: 0,
    obligationsPlannedTotal: 0,
    obligationsRemainingTotal: 0,
    ordinaryExpensesTotal: 0,
    piggyBankBalance: 0,
    piggyBankDepositsTotal: 0,
    piggyBankWithdrawalsTotal: 0,
    salaryDayOfMonth,
    savingsGoals: [],
    savingsGoalsDepositsTotal: 0,
    savingsGoalsWithdrawalsTotal: 0,
    todaySpendable: 0,
  };
}

export async function getHomeDashboard(): Promise<HomeDashboard> {
  const user = await getAuthedUser();

  const [
    profileResponse,
    financialSettingsResponse,
    periodResponse,
    dashboardResponse,
    obligationsResponse,
    savingsGoals,
  ] =
    await Promise.all([
      supabase
        .from('profiles')
        .select('nickname, avatar_path')
        .eq('user_id', user.id)
        .maybeSingle<ProfileRow>(),
      supabase
        .from('financial_settings')
        .select('salary_day_of_month')
        .eq('user_id', user.id)
        .maybeSingle<FinancialSettingsRow>(),
      supabase.rpc('get_active_reporting_period').maybeSingle<ReportingPeriodRow>(),
      supabase.rpc('get_active_period_dashboard').maybeSingle<ActivePeriodDashboardRow>(),
      supabase.rpc('get_active_period_obligation_status'),
      listSavingsGoals(),
    ]);

  if (profileResponse.error) {
    throw profileResponse.error;
  }

  if (periodResponse.error) {
    throw periodResponse.error;
  }

  if (financialSettingsResponse.error) {
    throw financialSettingsResponse.error;
  }

  if (dashboardResponse.error) {
    throw dashboardResponse.error;
  }

  if (obligationsResponse.error) {
    throw obligationsResponse.error;
  }

  const activeReportingPeriod = periodResponse.data ? mapReportingPeriod(periodResponse.data) : null;

  if (!activeReportingPeriod || !dashboardResponse.data) {
    return buildEmptyDashboard(
      profileResponse.data,
      financialSettingsResponse.data,
      activeReportingPeriod
    );
  }

  const dashboard = dashboardResponse.data;
  const currentBalance = toNumber(dashboard.current_balance);
  const freeMoney = toNumber(dashboard.free_money);
  const openingBalance = toNumber(dashboard.opening_balance);
  const todayOrdinaryExpensesTotal = toNumber(dashboard.today_ordinary_expenses_total);
  const salaryDayOfMonth = normalizeSalaryDayOfMonth(
    financialSettingsResponse.data?.salary_day_of_month
  );
  const { daysInPeriod, daysUntilNextSalary, nextSalaryDateLabel } = getPeriodDayMetrics(
    activeReportingPeriod.startDate,
    salaryDayOfMonth
  );
  const { nextDaysSpendable, todaySpendable } = getSpendableLimits(
    freeMoney,
    todayOrdinaryExpensesTotal,
    daysUntilNextSalary
  );

  return {
    activeReportingPeriod,
    avatarLetter: getAvatarLetter(profileResponse.data?.nickname ?? null),
    avatarPath: profileResponse.data?.avatar_path ?? null,
    currentBalance,
    daysInPeriod,
    daysUntilNextSalary,
    freeMoney,
    hasActivePeriod: true,
    incomeTotal: toNumber(dashboard.income_total),
    nickname: profileResponse.data?.nickname?.trim() || 'Пользователь',
    nextDaysSpendable,
    nextSalaryDateLabel,
    openingBalance,
    obligations: ((obligationsResponse.data ?? []) as ObligationStatusRow[]).map(
      mapObligationStatus
    ),
    obligationsPaidTotal: toNumber(dashboard.obligations_paid_total),
    obligationsPlannedTotal: toNumber(dashboard.obligations_planned_total),
    obligationsRemainingTotal: toNumber(dashboard.obligations_remaining_total),
    ordinaryExpensesTotal: toNumber(dashboard.ordinary_expenses_total),
    piggyBankBalance: toNumber(dashboard.piggy_bank_balance),
    piggyBankDepositsTotal: toNumber(dashboard.piggy_bank_deposits_total),
    piggyBankWithdrawalsTotal: toNumber(dashboard.piggy_bank_withdrawals_total),
    salaryDayOfMonth,
    savingsGoals,
    savingsGoalsDepositsTotal: toNumber(dashboard.savings_goals_deposits_total),
    savingsGoalsWithdrawalsTotal: toNumber(dashboard.savings_goals_withdrawals_total),
    todaySpendable,
  };
}

type UploadAvatarAsset = {
  fileName?: string | null;
  mimeType?: string | null;
  uri: string;
};

async function getFileArrayBuffer(uri: string) {
  const response = await fetch(uri);

  if (!response.ok) {
    throw new Error('Не удалось прочитать выбранный файл.');
  }

  return response.arrayBuffer();
}

function getAvatarFilePath(userId: string, fileExtension: string) {
  const safeExtension = fileExtension.toLowerCase() || 'jpg';
  return `${userId}/avatar.${safeExtension}`;
}

function getFileExtension(fileName?: string | null, mimeType?: string | null) {
  const fileNameExtension = fileName?.split('.').pop()?.toLowerCase();

  if (fileNameExtension) {
    return fileNameExtension;
  }

  if (mimeType === 'image/png') {
    return 'png';
  }

  if (mimeType === 'image/webp') {
    return 'webp';
  }

  return 'jpg';
}

export async function uploadAvatar(asset: UploadAvatarAsset) {
  const user = await getAuthedUser();

  const fileExtension = getFileExtension(asset.fileName, asset.mimeType);
  const filePath = getAvatarFilePath(user.id, fileExtension);
  const fileBody = await getFileArrayBuffer(asset.uri);

  const { error: uploadError } = await supabase.storage.from('avatars').upload(filePath, fileBody, {
    cacheControl: '3600',
    contentType: asset.mimeType ?? 'image/jpeg',
    upsert: true,
  });

  if (uploadError) {
    throw uploadError;
  }

  const { error: profileError } = await supabase.from('profiles').upsert(
    {
      user_id: user.id,
      avatar_path: filePath,
    },
    {
      onConflict: 'user_id',
    }
  );

  if (profileError) {
    throw profileError;
  }

  return filePath;
}
