import {
  HomeDashboard,
  HomeObligationStatus,
  ObligationStatus,
} from '@/src/features/home/home.types';
import { ReportingPeriod } from '@/src/features/reporting-period/reporting-period.types';
import { supabase } from '@/src/lib/supabase';

const SALARY_DAY_OF_MONTH = 10;

type ProfileRow = {
  avatar_path: string | null;
  nickname: string | null;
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
  obligations_paid_total: number | string | null;
  obligations_planned_total: number | string | null;
  obligations_remaining_total: number | string | null;
  ordinary_expenses_total: number | string | null;
  period_id: string | null;
  period_start_date: string | null;
  period_title: string | null;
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

function getDaysUntilNextMonthSalary(fromDate = new Date()) {
  const today = new Date(fromDate);
  today.setHours(0, 0, 0, 0);

  const salaryDate = new Date(today.getFullYear(), today.getMonth() + 1, SALARY_DAY_OF_MONTH);
  const daysUntilNextSalary = Math.max(
    1,
    Math.round((salaryDate.getTime() - today.getTime()) / 86400000)
  );

  return daysUntilNextSalary;
}

function getPeriodDayMetrics(startDate: string) {
  const start = new Date(`${startDate}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const daysInPeriod = Math.max(
    1,
    Math.floor((today.getTime() - start.getTime()) / 86400000) + 1
  );
  const daysUntilNextSalary = getDaysUntilNextMonthSalary(today);

  return { daysInPeriod, daysUntilNextSalary };
}

function buildEmptyDashboard(
  profile: ProfileRow | null,
  activeReportingPeriod: ReportingPeriod | null
): HomeDashboard {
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
    obligations: [],
    obligationsPaidTotal: 0,
    obligationsPlannedTotal: 0,
    obligationsRemainingTotal: 0,
    ordinaryExpensesTotal: 0,
    todaySpendable: 0,
  };
}

export async function getHomeDashboard(): Promise<HomeDashboard> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    throw userError;
  }

  if (!user) {
    throw new Error('Пользователь не авторизован.');
  }

  const [profileResponse, periodResponse, dashboardResponse, obligationsResponse] =
    await Promise.all([
      supabase
        .from('profiles')
        .select('nickname, avatar_path')
        .eq('user_id', user.id)
        .maybeSingle<ProfileRow>(),
      supabase.rpc('get_active_reporting_period').maybeSingle<ReportingPeriodRow>(),
      supabase.rpc('get_active_period_dashboard').maybeSingle<ActivePeriodDashboardRow>(),
      supabase.rpc('get_active_period_obligation_status'),
    ]);

  if (profileResponse.error) {
    throw profileResponse.error;
  }

  if (periodResponse.error) {
    throw periodResponse.error;
  }

  if (dashboardResponse.error) {
    throw dashboardResponse.error;
  }

  if (obligationsResponse.error) {
    throw obligationsResponse.error;
  }

  const activeReportingPeriod = periodResponse.data ? mapReportingPeriod(periodResponse.data) : null;

  if (!activeReportingPeriod || !dashboardResponse.data) {
    return buildEmptyDashboard(profileResponse.data, activeReportingPeriod);
  }

  const dashboard = dashboardResponse.data;
  const currentBalance = toNumber(dashboard.current_balance);
  const freeMoney = toNumber(dashboard.free_money);
  const { daysInPeriod, daysUntilNextSalary } = getPeriodDayMetrics(
    activeReportingPeriod.startDate
  );
  const todaySpendable = freeMoney > 0 ? Math.floor(freeMoney / daysUntilNextSalary) : 0;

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
    obligations: ((obligationsResponse.data ?? []) as ObligationStatusRow[]).map(
      mapObligationStatus
    ),
    obligationsPaidTotal: toNumber(dashboard.obligations_paid_total),
    obligationsPlannedTotal: toNumber(dashboard.obligations_planned_total),
    obligationsRemainingTotal: toNumber(dashboard.obligations_remaining_total),
    ordinaryExpensesTotal: toNumber(dashboard.ordinary_expenses_total),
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
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError) {
    throw userError;
  }

  if (!user) {
    throw new Error('Пользователь не авторизован.');
  }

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
