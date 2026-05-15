import { supabase } from '@/src/lib/supabase';
import { ProfileSettings } from '@/src/features/profile/profile.types';

type ProfileRow = {
  avatar_path: string | null;
  nickname: string | null;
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

  const { data, error } = await supabase
    .from('profiles')
    .select('nickname, avatar_path')
    .eq('user_id', user.id)
    .maybeSingle<ProfileRow>();

  if (error) {
    throw error;
  }

  const fallbackNickname =
    user.email?.split('@')[0]?.trim() || user.user_metadata?.nickname || 'Пользователь';
  const nickname = data?.nickname && data.nickname.trim() ? data.nickname : fallbackNickname;

  return {
    nickname,
    avatarPath: data?.avatar_path ?? null,
    avatarLetter: getAvatarLetter(nickname),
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
