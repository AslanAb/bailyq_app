import Ionicons from '@expo/vector-icons/Ionicons';
import { yupResolver } from '@hookform/resolvers/yup';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as yup from 'yup';

import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { FormInputField } from '@/src/components/form-input-field';
import {
  useRemoveProfileAvatarMutation,
  useUpdateNicknameMutation,
  useUploadProfileAvatarMutation,
} from '@/src/features/profile/profile.mutations';
import { useProfileSettingsQuery } from '@/src/features/profile/profile.queries';
import { sanitizePasswordInput } from '@/src/lib/form-validation';
import { supabase } from '@/src/lib/supabase';
import { showErrorToast, showSuccessToast } from '@/src/lib/toast';

const nicknameSchema = yup
  .object({
    nickname: yup.string().trim().required('Введите никнейм.'),
  })
  .required();

const passwordChangeSchema = yup
  .object({
    newPassword: yup
      .string()
      .trim()
      .required('Введите новый пароль.')
      .min(6, 'Пароль должен быть не короче 6 символов.'),
    passwordRepeat: yup
      .string()
      .required('Повторите новый пароль.')
      .oneOf([yup.ref('newPassword')], 'Пароли не совпадают.'),
  })
  .required();

type NicknameFormValues = yup.InferType<typeof nicknameSchema>;
type PasswordChangeFormValues = yup.InferType<typeof passwordChangeSchema>;

export default function ProfileScreen() {
  const [avatarRefreshToken, setAvatarRefreshToken] = useState(0);
  const [isEditingNickname, setIsEditingNickname] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [signOutLoading, setSignOutLoading] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const { data, error, isLoading } = useProfileSettingsQuery();
  const uploadAvatarMutation = useUploadProfileAvatarMutation();
  const removeAvatarMutation = useRemoveProfileAvatarMutation();
  const updateNicknameMutation = useUpdateNicknameMutation();
  const {
    control: nicknameControl,
    handleSubmit: handleNicknameSubmit,
    reset: resetNicknameForm,
  } = useForm<NicknameFormValues>({
    defaultValues: {
      nickname: '',
    },
    resolver: yupResolver(nicknameSchema),
  });
  const {
    control: passwordControl,
    handleSubmit: handlePasswordSubmit,
    reset: resetPasswordForm,
    watch: watchPassword,
  } = useForm<PasswordChangeFormValues>({
    defaultValues: {
      newPassword: '',
      passwordRepeat: '',
    },
    resolver: yupResolver(passwordChangeSchema),
  });
  const newPasswordValue = watchPassword('newPassword');
  const passwordRepeatValue = watchPassword('passwordRepeat');

  const avatarUrl = useMemo(() => {
    if (!data?.avatarPath) {
      return null;
    }

    const publicUrl = supabase.storage.from('avatars').getPublicUrl(data.avatarPath).data.publicUrl;
    return avatarRefreshToken ? `${publicUrl}?t=${avatarRefreshToken}` : publicUrl;
  }, [avatarRefreshToken, data?.avatarPath]);

  useEffect(() => {
    resetNicknameForm({
      nickname: data?.nickname ?? '',
    });
  }, [data?.nickname, resetNicknameForm]);

  const displayedNickname = data?.nickname?.trim() || 'Пользователь';

  useEffect(() => {
    if (error) {
      showErrorToast({
        text1: 'Ошибка',
        text2: error.message,
      });
    }
  }, [error]);

  useEffect(() => {
    const mutationError =
      uploadAvatarMutation.error || removeAvatarMutation.error || updateNicknameMutation.error;

    if (mutationError) {
      showErrorToast({
        text1: 'Ошибка',
        text2: mutationError.message,
      });
    }
  }, [removeAvatarMutation.error, updateNicknameMutation.error, uploadAvatarMutation.error]);

  useEffect(() => {
    if (uploadAvatarMutation.isSuccess || removeAvatarMutation.isSuccess) {
      setAvatarRefreshToken(Date.now());
    }
  }, [removeAvatarMutation.isSuccess, uploadAvatarMutation.isSuccess]);

  const handleSaveNickname = handleNicknameSubmit(async ({ nickname }) => {
    const trimmedNickname = nickname.trim();

    await updateNicknameMutation.mutateAsync(trimmedNickname);
    resetNicknameForm({ nickname: trimmedNickname });
    setIsEditingNickname(false);
    showSuccessToast({
      text1: 'Готово',
      text2: 'Никнейм обновлен.',
    });
  });

  const handleUploadAvatar = async () => {
    const uploadedPath = await uploadAvatarMutation.mutateAsync();

    if (uploadedPath) {
      showSuccessToast({
        text1: 'Готово',
        text2: 'Аватарка обновлена.',
      });
    }
  };

  const handleRemoveAvatar = async () => {
    await removeAvatarMutation.mutateAsync();
    showSuccessToast({
      text1: 'Готово',
      text2: 'Аватарка удалена.',
    });
  };

  const handleChangePassword = handlePasswordSubmit(async ({ newPassword }) => {
    try {
      setPasswordLoading(true);

      const { error: passwordError } = await supabase.auth.updateUser({
        password: newPassword.trim(),
      });

      if (passwordError) {
        showErrorToast({
          text1: 'Ошибка',
          text2: passwordError.message,
        });
        return;
      }

      resetPasswordForm({
        newPassword: '',
        passwordRepeat: '',
      });
      setIsChangingPassword(false);
      showSuccessToast({
        text1: 'Готово',
        text2: 'Пароль обновлен.',
      });
    } finally {
      setPasswordLoading(false);
    }
  });

  const handleSignOut = async () => {
    try {
      setSignOutLoading(true);

      const { error: signOutError } = await supabase.auth.signOut();

      if (signOutError) {
        showErrorToast({
          text1: 'Ошибка',
          text2: signOutError.message,
        });
        return;
      }

      router.replace('/');
    } finally {
      setSignOutLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background-0">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: 24,
            paddingTop: 24,
            paddingBottom: 96,
          }}
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <VStack space="lg">
            <Box className="flex-row items-center justify-between">
              <Pressable onPress={() => router.back()} className="h-10 w-10 items-center justify-center">
                <Ionicons name="arrow-back" size={22} color="#111827" />
              </Pressable>

              <Heading size="lg" className="text-typography-900">
                Настройки профиля
              </Heading>

              <Box className="h-10 w-10" />
            </Box>

            <Box className="rounded-3xl border border-outline-200 bg-background-50 px-5 py-5">
              <VStack space="lg" className="items-center">
                <Box className="h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-primary-100">
                  {avatarUrl ? (
                    <Image
                      source={avatarUrl}
                      contentFit="cover"
                      contentPosition="center"
                      style={{ width: '100%', height: '100%' }}
                    />
                  ) : (
                    <Text className="text-2xl font-bold text-primary-700">
                      {data?.avatarLetter ?? 'A'}
                    </Text>
                  )}
                </Box>

                <VStack space="sm" className="w-full">
                  <Button
                    size="md"
                    action="primary"
                    onPress={handleUploadAvatar}
                    disabled={uploadAvatarMutation.isPending || removeAvatarMutation.isPending}
                  >
                    <ButtonText>
                      {uploadAvatarMutation.isPending ? 'Загружаем...' : 'Изменить аватарку'}
                    </ButtonText>
                  </Button>

                  <Button
                    size="md"
                    variant="outline"
                    action="negative"
                    onPress={handleRemoveAvatar}
                    disabled={
                      !data?.avatarPath || uploadAvatarMutation.isPending || removeAvatarMutation.isPending
                    }
                  >
                    <ButtonText>
                      {removeAvatarMutation.isPending ? 'Удаляем...' : 'Удалить аватарку'}
                    </ButtonText>
                  </Button>
                </VStack>
              </VStack>
            </Box>

            <Box className="rounded-3xl border border-outline-200 bg-background-50 px-5 py-5">
              <VStack space="md">
                <Text className="text-sm text-typography-500">Никнейм</Text>
                <Text className="text-lg font-semibold text-typography-900">{displayedNickname}</Text>

                {isEditingNickname ? (
                  <VStack space="md">
                    <FormInputField
                      control={nicknameControl}
                      name="nickname"
                      label="Новый никнейм"
                      inputProps={{
                        placeholder: 'Введите никнейм',
                        autoCapitalize: 'none',
                        autoCorrect: false,
                      }}
                    />

                    <Button
                      size="md"
                      action="primary"
                      onPress={handleSaveNickname}
                      disabled={isLoading || updateNicknameMutation.isPending}
                    >
                      <ButtonText>
                        {updateNicknameMutation.isPending ? 'Сохраняем...' : 'Сохранить никнейм'}
                      </ButtonText>
                    </Button>
                  </VStack>
                ) : (
                  <Button
                    size="md"
                    variant="outline"
                    action="primary"
                    onPress={() => {
                      resetNicknameForm({ nickname: displayedNickname });
                      setIsEditingNickname(true);
                    }}
                    disabled={isLoading || updateNicknameMutation.isPending}
                  >
                    <ButtonText>Изменить никнейм</ButtonText>
                  </Button>
                )}
              </VStack>
            </Box>

            <Box className="rounded-3xl border border-outline-200 bg-background-50 px-5 py-5">
              <VStack space="md">
                <Heading size="md" className="text-typography-900">
                  Смена пароля
                </Heading>

                {isChangingPassword ? (
                  <VStack space="md">
                    <FormInputField
                      control={passwordControl}
                      name="newPassword"
                      label="Новый пароль"
                      helperText="Допустимы латиница, цифры и спецсимволы."
                      transformValue={sanitizePasswordInput}
                      inputProps={{
                        placeholder: 'Введите новый пароль',
                        secureTextEntry: true,
                        autoCapitalize: 'none',
                        autoCorrect: false,
                        textContentType: 'newPassword',
                      }}
                    />

                    <FormInputField
                      control={passwordControl}
                      name="passwordRepeat"
                      label="Повторите пароль"
                      transformValue={sanitizePasswordInput}
                      inputProps={{
                        placeholder: 'Повторите новый пароль',
                        secureTextEntry: true,
                        autoCapitalize: 'none',
                        autoCorrect: false,
                        textContentType: 'password',
                      }}
                    />

                    <Button
                      size="md"
                      action="primary"
                      onPress={handleChangePassword}
                      disabled={passwordLoading || !newPasswordValue?.trim() || !passwordRepeatValue?.trim()}
                    >
                      <ButtonText>{passwordLoading ? 'Сохраняем...' : 'Сменить пароль'}</ButtonText>
                    </Button>
                  </VStack>
                ) : (
                  <Button
                    size="md"
                    variant="outline"
                    action="primary"
                    onPress={() => {
                      resetPasswordForm({
                        newPassword: '',
                        passwordRepeat: '',
                      });
                      setIsChangingPassword(true);
                    }}
                    disabled={passwordLoading}
                  >
                    <ButtonText>Изменить пароль</ButtonText>
                  </Button>
                )}
              </VStack>
            </Box>

            <Button size="lg" action="negative" onPress={handleSignOut} disabled={signOutLoading}>
              <ButtonText>{signOutLoading ? 'Выходим...' : 'Выйти'}</ButtonText>
            </Button>
          </VStack>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
