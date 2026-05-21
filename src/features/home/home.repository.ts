import { HomeDashboard } from '@/src/features/home/home.types';
import { ReportingPeriod } from '@/src/features/reporting-period/reporting-period.types';
import { supabase } from '@/src/lib/supabase';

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
  obligations_remaining_total: number | string | null;
  period_id: string | null;
  period_start_date: string | null;
  period_title: string | null;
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

  const [profileResponse, periodResponse, dashboardResponse] = await Promise.all([
    supabase
      .from('profiles')
      .select('nickname, avatar_path')
      .eq('user_id', user.id)
      .maybeSingle<ProfileRow>(),
    supabase.rpc('get_active_reporting_period').maybeSingle<ReportingPeriodRow>(),
    supabase.rpc('get_active_period_dashboard').maybeSingle<ActivePeriodDashboardRow>(),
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

  const activeReportingPeriod = periodResponse.data ? mapReportingPeriod(periodResponse.data) : null;
  const dashboard = dashboardResponse.data;
  const currentBalance = toNumber(dashboard?.current_balance);
  const freeMoney = toNumber(dashboard?.free_money);
  const mandatoryExpensesTotal = toNumber(dashboard?.obligations_remaining_total);

  return {
    activeReportingPeriod,
    nickname: profileResponse.data?.nickname?.trim() || 'Пользователь',
    avatarLetter: getAvatarLetter(profileResponse.data?.nickname ?? null),
    avatarPath: profileResponse.data?.avatar_path ?? null,
    currentBalance,
    safetyBuffer: 0,
    freeMoney,
    mandatoryExpensesTotal,
    debtObligationsTotal: 0,
    kaspiRedTotal: 0,
    todaySpendable: freeMoney,
    plannedSalaryDate: null,
    daysUntilSalary: null,
  };
}

type UploadAvatarAsset = {
  fileName?: string | null;
  mimeType?: string | null;
  uri: string;
};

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
