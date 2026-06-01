import { supabase } from '@/src/lib/supabase';

export function getAvatarPublicUrl(
  avatarPath: string | null | undefined,
  cacheKey: number | string
) {
  if (!avatarPath) {
    return null;
  }

  const publicUrl = supabase.storage.from('avatars').getPublicUrl(avatarPath).data.publicUrl;

  return `${publicUrl}?v=${cacheKey}`;
}
