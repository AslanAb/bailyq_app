import { supabase } from '@/src/lib/supabase';
import { normalizeSalaryDayOfMonth } from '@/src/features/profile/profile.constants';
import { ProfileSettings } from '@/src/features/profile/profile.types';

type ProfileRow = {
  avatar_path: string | null;
  nickname: string | null;
};

type FinancialSettingsRow = {
  salary_day_of_month: number | null;
};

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

function getFileExtension(fileName?: string | null, mimeType?: string | null) {
  const normalizedMime = mimeType?.toLowerCase() ?? null;

  if (normalizedMime === 'image/heic' || normalizedMime === 'image/heif') {
    return 'jpg';
  }

  const fileNameExtension = fileName?.split('.').pop()?.toLowerCase();

  if (fileNameExtension === 'heic' || fileNameExtension === 'heif') {
    return 'jpg';
  }

  if (fileNameExtension && ['jpg', 'jpeg', 'png', 'webp'].includes(fileNameExtension)) {
    return fileNameExtension === 'jpeg' ? 'jpg' : fileNameExtension;
  }

  if (normalizedMime === 'image/png') {
    return 'png';
  }

  if (normalizedMime === 'image/webp') {
    return 'webp';
  }

  return 'jpg';
}

function normalizeAvatarContentType(mimeType?: string | null) {
  const normalizedMime = mimeType?.toLowerCase() ?? null;

  if (
    normalizedMime === 'image/jpeg' ||
    normalizedMime === 'image/png' ||
    normalizedMime === 'image/webp'
  ) {
    return normalizedMime;
  }

  return 'image/jpeg';
}

function getAvatarFilePath(userId: string, fileExtension: string) {
  const safeExtension = fileExtension.toLowerCase() || 'jpg';
  return `${userId}/avatar.${safeExtension}`;
}

async function getCurrentUser() {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) {
    throw error;
  }

  if (!user) {
    throw new Error('Пользователь не авторизован.');
  }

  return user;
}

export async function getProfileSettings(): Promise<ProfileSettings> {
  const user = await getCurrentUser();

  const [profileResponse, financialSettingsResponse] = await Promise.all([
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
  ]);

  if (profileResponse.error) {
    throw profileResponse.error;
  }

  if (financialSettingsResponse.error) {
    throw financialSettingsResponse.error;
  }

  const fallbackNickname =
    user.email?.split('@')[0]?.trim() || user.user_metadata?.nickname || 'Пользователь';
  const nickname =
    profileResponse.data?.nickname && profileResponse.data.nickname.trim()
      ? profileResponse.data.nickname
      : fallbackNickname;

  return {
    nickname,
    avatarPath: profileResponse.data?.avatar_path ?? null,
    avatarLetter: getAvatarLetter(nickname),
    salaryDayOfMonth: normalizeSalaryDayOfMonth(financialSettingsResponse.data?.salary_day_of_month),
  };
}

export async function updateNickname(nickname: string) {
  const user = await getCurrentUser();

  if (!nickname.trim()) {
    throw new Error('Никнейм не может быть пустым.');
  }

  const { error } = await supabase.from('profiles').upsert(
    {
      user_id: user.id,
      nickname,
    },
    {
      onConflict: 'user_id',
    }
  );

  if (error) {
    throw error;
  }

  return nickname;
}

export async function updateSalaryDayOfMonth(salaryDayOfMonth: number) {
  const user = await getCurrentUser();
  const normalizedDay = normalizeSalaryDayOfMonth(salaryDayOfMonth);

  const { error } = await supabase.from('financial_settings').upsert(
    {
      user_id: user.id,
      salary_day_of_month: normalizedDay,
    },
    {
      onConflict: 'user_id',
    }
  );

  if (error) {
    throw error;
  }

  return normalizedDay;
}

type UploadAvatarAsset = {
  fileName?: string | null;
  mimeType?: string | null;
  uri: string;
};

export async function uploadAvatar(asset: UploadAvatarAsset) {
  const user = await getCurrentUser();
  const fileExtension = getFileExtension(asset.fileName, asset.mimeType);
  const filePath = getAvatarFilePath(user.id, fileExtension);
  const fileBody = await getFileArrayBuffer(asset.uri);

  const { error: uploadError } = await supabase.storage.from('avatars').upload(filePath, fileBody, {
    cacheControl: '3600',
    contentType: normalizeAvatarContentType(asset.mimeType),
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

export async function removeAvatar() {
  const user = await getCurrentUser();
  const { data: profile, error: profileReadError } = await supabase
    .from('profiles')
    .select('avatar_path')
    .eq('user_id', user.id)
    .maybeSingle<{ avatar_path: string | null }>();

  if (profileReadError) {
    throw profileReadError;
  }

  if (profile?.avatar_path) {
    const { error: removeError } = await supabase.storage.from('avatars').remove([profile.avatar_path]);

    if (removeError) {
      throw removeError;
    }
  }

  const { error: profileUpdateError } = await supabase.from('profiles').upsert(
    {
      user_id: user.id,
      avatar_path: null,
    },
    {
      onConflict: 'user_id',
    }
  );

  if (profileUpdateError) {
    throw profileUpdateError;
  }
}
