import { HomeDashboard } from '@/src/features/home/home.types';
import { supabase } from '@/src/lib/supabase';

type HomeDashboardRpcRow = {
  avatar_path: string | null;
  current_balance: number | string | null;
  days_until_salary: number | null;
  debt_obligations_total: number | string | null;
  free_money: number | string | null;
  kaspi_red_total: number | string | null;
  mandatory_expenses_total: number | string | null;
  nickname: string | null;
  planned_salary_date: string | null;
  safety_buffer: number | string | null;
  today_spendable: number | string | null;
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
  const { data, error } = await supabase
    .rpc('get_home_dashboard', {
      p_target_date: new Date().toISOString().slice(0, 10),
    })
    .single<HomeDashboardRpcRow>();

  if (error) {
    throw error;
  }

  const currentBalance = toNumber(data?.current_balance);
  const safetyBuffer = toNumber(data?.safety_buffer);
  const mandatoryExpensesTotal = toNumber(data?.mandatory_expenses_total);
  const debtObligationsTotal = toNumber(data?.debt_obligations_total);
  const kaspiRedTotal = toNumber(data?.kaspi_red_total);
  const freeMoney = toNumber(data?.free_money);
  const todaySpendable = toNumber(data?.today_spendable);

  return {
    nickname: data?.nickname?.trim() || 'Пользователь',
    avatarLetter: getAvatarLetter(data?.nickname ?? null),
    avatarPath: data?.avatar_path ?? null,
    currentBalance,
    safetyBuffer,
    freeMoney,
    mandatoryExpensesTotal,
    debtObligationsTotal,
    kaspiRedTotal,
    todaySpendable,
    plannedSalaryDate: data?.planned_salary_date ?? null,
    daysUntilSalary: data?.days_until_salary ?? null,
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
