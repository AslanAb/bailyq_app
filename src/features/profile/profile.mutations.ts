import * as ImagePicker from 'expo-image-picker';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { homeQueryKeys } from '@/src/features/home/home.queries';
import { invalidateAfterSalarySettingsChange } from '@/src/features/transactions/invalidate-after-transaction';
import { profileQueryKeys } from '@/src/features/profile/profile.queries';
import {
  removeAvatar,
  updateNickname,
  updateSalaryDayOfMonth,
  uploadAvatar,
} from '@/src/features/profile/profile.repository';
import { ProfileSettings } from '@/src/features/profile/profile.types';

async function pickAvatarImage() {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

  if (!permission.granted) {
    throw new Error('Нужен доступ к галерее, чтобы выбрать аватарку.');
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.8,
  });

  if (result.canceled || !result.assets[0]) {
    return null;
  }

  return result.assets[0];
}

export function useUploadProfileAvatarMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const asset = await pickAvatarImage();

      if (!asset) {
        return null;
      }

      return uploadAvatar(asset);
    },
    onSuccess: async (avatarPath) => {
      if (!avatarPath) {
        return;
      }

      queryClient.setQueryData<ProfileSettings | undefined>(profileQueryKeys.settings, (current) => {
        if (!current) {
          return current;
        }

        return {
          ...current,
          avatarPath,
        };
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: profileQueryKeys.settings }),
        queryClient.invalidateQueries({ queryKey: homeQueryKeys.dashboard }),
      ]);
    },
  });
}

export function useRemoveProfileAvatarMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: removeAvatar,
    onSuccess: async () => {
      queryClient.setQueryData<ProfileSettings | undefined>(profileQueryKeys.settings, (current) => {
        if (!current) {
          return current;
        }

        return {
          ...current,
          avatarPath: null,
        };
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: profileQueryKeys.settings }),
        queryClient.invalidateQueries({ queryKey: homeQueryKeys.dashboard }),
      ]);
    },
  });
}

export function useUpdateNicknameMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateNickname,
    onSuccess: async (nickname) => {
      queryClient.setQueryData<ProfileSettings | undefined>(profileQueryKeys.settings, (current) => {
        if (!current) {
          return current;
        }

        return {
          ...current,
          nickname,
          avatarLetter: nickname.trim().charAt(0).toUpperCase() || 'A',
        };
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: profileQueryKeys.settings }),
        queryClient.invalidateQueries({ queryKey: homeQueryKeys.dashboard }),
      ]);
    },
  });
}

export function useUpdateSalaryDayOfMonthMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateSalaryDayOfMonth,
    onSuccess: async (salaryDayOfMonth) => {
      queryClient.setQueryData<ProfileSettings | undefined>(profileQueryKeys.settings, (current) => {
        if (!current) {
          return current;
        }

        return {
          ...current,
          salaryDayOfMonth,
        };
      });

      await Promise.all([
        queryClient.invalidateQueries({ queryKey: profileQueryKeys.settings }),
        invalidateAfterSalarySettingsChange(queryClient),
      ]);
    },
  });
}
