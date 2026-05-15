import { useQuery } from '@tanstack/react-query';

import { getProfileSettings } from '@/src/features/profile/profile.repository';

export const profileQueryKeys = {
  settings: ['profile-settings'] as const,
};

export function useProfileSettingsQuery() {
  return useQuery({
    queryKey: profileQueryKeys.settings,
    queryFn: getProfileSettings,
    staleTime: 1000 * 60 * 5,
  });
}
