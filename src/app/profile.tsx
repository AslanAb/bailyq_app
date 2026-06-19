import Ionicons from '@expo/vector-icons/Ionicons';
import { yupResolver } from '@hookform/resolvers/yup';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Platform, Pressable, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as yup from 'yup';

import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { FormInputField } from '@/src/components/form-input-field';
import { KeyboardAwareScreen } from '@/src/components/keyboard-aware-screen';
import { AvatarFullscreenModal } from '@/src/components/avatar-fullscreen-modal';
import {
  useRemoveProfileAvatarMutation,
  useUpdateNicknameMutation,
  useUpdateSalaryDayOfMonthMutation,
  useUploadProfileAvatarMutation,
} from '@/src/features/profile/profile.mutations';
import { useProfileSettingsQuery } from '@/src/features/profile/profile.queries';
import { DEFAULT_SALARY_DAY_OF_MONTH } from '@/src/features/profile/profile.constants';
import { ThemeSettingsSection } from '@/src/features/profile/components/theme-settings-section';
import { useScreenRefresh } from '@/src/hooks/use-screen-refresh';
import { getAvatarPublicUrl } from '@/src/lib/avatar-url';
import {
  PASSWORD_REQUIREMENTS_HINT,
  passwordSchema,
  sanitizePasswordInput,
} from '@/src/lib/form-validation';
import { changeUserPassword } from '@/src/lib/auth-user-update';
import { getUserFacingErrorMessage } from '@/src/lib/user-facing-errors';
import { supabase } from '@/src/lib/supabase';
import { showErrorToast, showSuccessToast } from '@/src/lib/toast';
import { ZhanekoColors } from '@/src/theme/colors';

const nicknameSchema = yup
  .object({
    nickname: yup.string().trim().required('Введите никнейм.'),
  })
  .required();

const passwordChangeSchema = yup
  .object({
    currentPassword: yup.string().trim().required('Введите текущий пароль.'),
    newPassword: passwordSchema
      .label('Новый пароль')
      .notOneOf([yup.ref('currentPassword')], 'Новый пароль должен отличаться от текущего.'),
    passwordRepeat: yup
      .string()
      .required('Повторите новый пароль.')
      .oneOf([yup.ref('newPassword')], 'Пароли не совпадают.'),
  })
  .required();

const salaryDaySchema = yup
  .object({
    salaryDayOfMonth: yup
      .string()
      .trim()
      .required('Введите день зарплаты.')
      .test('salary-day-range', 'Введите число от 1 до 31.', (value) => {
        const parsed = Number.parseInt(value ?? '', 10);
        return Number.isInteger(parsed) && parsed >= 1 && parsed <= 31;
      }),
  })
  .required();

type NicknameFormValues = yup.InferType<typeof nicknameSchema>;
type PasswordChangeFormValues = yup.InferType<typeof passwordChangeSchema>;
type SalaryDayFormValues = yup.InferType<typeof salaryDaySchema>;

function sanitizeSalaryDayInput(value: string) {
  return value.replace(/\D/g, '').slice(0, 2);
}

export default function ProfileScreen() {
  const [isEditingNickname, setIsEditingNickname] = useState(false);
  const [isEditingSalaryDay, setIsEditingSalaryDay] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [signOutLoading, setSignOutLoading] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [isAvatarFullscreenVisible, setIsAvatarFullscreenVisible] = useState(false);
  const { data, error, isLoading, refetch, dataUpdatedAt } = useProfileSettingsQuery();
  const { isRefreshing, onRefresh } = useScreenRefresh(async () => {
    await refetch();
  });

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch])
  );
  const uploadAvatarMutation = useUploadProfileAvatarMutation();
  const removeAvatarMutation = useRemoveProfileAvatarMutation();
  const updateNicknameMutation = useUpdateNicknameMutation();
  const updateSalaryDayOfMonthMutation = useUpdateSalaryDayOfMonthMutation();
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
      currentPassword: '',
      newPassword: '',
      passwordRepeat: '',
    },
    resolver: yupResolver(passwordChangeSchema),
  });
  const {
    control: salaryDayControl,
    handleSubmit: handleSalaryDaySubmit,
    reset: resetSalaryDayForm,
    watch: watchSalaryDay,
  } = useForm<SalaryDayFormValues>({
    defaultValues: {
      salaryDayOfMonth: String(DEFAULT_SALARY_DAY_OF_MONTH),
    },
    resolver: yupResolver(salaryDaySchema),
  });
  const currentPasswordValue = watchPassword('currentPassword');
  const newPasswordValue = watchPassword('newPassword');
  const passwordRepeatValue = watchPassword('passwordRepeat');
  const salaryDayValue = watchSalaryDay('salaryDayOfMonth');

  const avatarUrl = useMemo(
    () => getAvatarPublicUrl(data?.avatarPath, dataUpdatedAt),
    [data?.avatarPath, dataUpdatedAt]
  );

  const openPasswordChangeForm = useCallback(() => {
    resetPasswordForm({
      currentPassword: '',
      newPassword: '',
      passwordRepeat: '',
    });
    setIsChangingPassword(true);
  }, [resetPasswordForm]);

  const closePasswordChangeForm = useCallback(() => {
    setIsChangingPassword(false);
    resetPasswordForm({
      currentPassword: '',
      newPassword: '',
      passwordRepeat: '',
    });
  }, [resetPasswordForm]);

  useEffect(() => {
    resetNicknameForm({
      nickname: data?.nickname ?? '',
    });
  }, [data?.nickname, resetNicknameForm]);

  useEffect(() => {
    resetSalaryDayForm({
      salaryDayOfMonth: String(data?.salaryDayOfMonth ?? DEFAULT_SALARY_DAY_OF_MONTH),
    });
  }, [data?.salaryDayOfMonth, resetSalaryDayForm]);

  const displayedNickname = data?.nickname?.trim() || 'Пользователь';
  const displayedSalaryDayOfMonth = data?.salaryDayOfMonth ?? DEFAULT_SALARY_DAY_OF_MONTH;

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
      uploadAvatarMutation.error ||
      removeAvatarMutation.error ||
      updateNicknameMutation.error ||
      updateSalaryDayOfMonthMutation.error;

    if (mutationError) {
      showErrorToast({
        text1: 'Ошибка',
        text2: mutationError.message,
      });
    }
  }, [
    removeAvatarMutation.error,
    updateNicknameMutation.error,
    updateSalaryDayOfMonthMutation.error,
    uploadAvatarMutation.error,
  ]);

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

  const handleSaveSalaryDay = handleSalaryDaySubmit(async ({ salaryDayOfMonth }) => {
    const parsedSalaryDayOfMonth = Number.parseInt(salaryDayOfMonth, 10);

    await updateSalaryDayOfMonthMutation.mutateAsync(parsedSalaryDayOfMonth);
    resetSalaryDayForm({ salaryDayOfMonth: String(parsedSalaryDayOfMonth) });
    setIsEditingSalaryDay(false);
    showSuccessToast({
      text1: 'Готово',
      text2: 'Плановая дата зарплаты обновлена.',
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

  const handleChangePassword = handlePasswordSubmit(async ({ currentPassword, newPassword }) => {
    try {
      setPasswordLoading(true);

      const { error: passwordError } = await changeUserPassword(currentPassword, newPassword);

      if (passwordError) {
        showErrorToast({
          text1: 'Ошибка',
          text2: getUserFacingErrorMessage(passwordError) ?? passwordError.message,
        });
        return;
      }

      closePasswordChangeForm();
      showSuccessToast({
        text1: 'Готово',
        text2: 'Пароль обновлен.',
      });
    } catch (error) {
      showErrorToast({
        text1: 'Ошибка',
        text2: getUserFacingErrorMessage(error) ?? 'Не удалось сменить пароль.',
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
      <KeyboardAwareScreen
        className="flex-1"
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 24,
          paddingTop: 24,
          paddingBottom: 96,
        }}
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => {
                void onRefresh();
              }}
              tintColor={ZhanekoColors.icon}
              colors={[ZhanekoColors.icon]}
              progressViewOffset={12}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          <VStack space="lg">
            <Box className="flex-row items-center justify-between">
              <Pressable onPress={() => router.back()} className="h-10 w-10 items-center justify-center">
                <Ionicons name="arrow-back" size={22} color={ZhanekoColors.icon} />
              </Pressable>

              <Heading size="lg" className="text-typography-900">
                Настройки профиля
              </Heading>

              <Box className="h-10 w-10" />
            </Box>

            <Box className="rounded-3xl border border-outline-200 bg-background-50 px-5 py-5">
              <VStack space="lg" className="items-center">
                <Pressable
                  onPress={() => {
                    setIsAvatarFullscreenVisible(true);
                  }}
                  accessibilityLabel="Открыть аватар"
                  className="h-24 w-24 overflow-hidden rounded-full bg-primary-100"
                >
                  <Box className="h-full w-full items-center justify-center">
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
                </Pressable>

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
                <Text className="text-sm text-typography-500">Плановая дата зарплаты</Text>
                <Text className="text-lg font-semibold text-typography-900">
                  {displayedSalaryDayOfMonth} число месяца
                </Text>
                <Text className="text-sm text-typography-500">
                  Используется для расчета блока «Можно сегодня» на главной странице.
                </Text>

                {isEditingSalaryDay ? (
                  <VStack space="md">
                    <FormInputField
                      control={salaryDayControl}
                      name="salaryDayOfMonth"
                      label="День месяца"
                      transformValue={sanitizeSalaryDayInput}
                      inputProps={{
                        placeholder: 'Например, 10',
                        keyboardType: 'number-pad',
                      }}
                    />

                    <Button
                      size="md"
                      action="primary"
                      onPress={handleSaveSalaryDay}
                      disabled={
                        isLoading ||
                        updateSalaryDayOfMonthMutation.isPending ||
                        !salaryDayValue?.trim()
                      }
                    >
                      <ButtonText>
                        {updateSalaryDayOfMonthMutation.isPending
                          ? 'Сохраняем...'
                          : 'Сохранить день зарплаты'}
                      </ButtonText>
                    </Button>
                  </VStack>
                ) : (
                  <Button
                    size="md"
                    variant="outline"
                    action="primary"
                    onPress={() => {
                      resetSalaryDayForm({
                        salaryDayOfMonth: String(displayedSalaryDayOfMonth),
                      });
                      setIsEditingSalaryDay(true);
                    }}
                    disabled={isLoading || updateSalaryDayOfMonthMutation.isPending}
                  >
                    <ButtonText>Изменить день зарплаты</ButtonText>
                  </Button>
                )}
              </VStack>
            </Box>

            <ThemeSettingsSection />

            <Box className="rounded-3xl border border-outline-200 bg-background-50 px-5 py-5">
              <VStack space="md">
                <Heading size="md" className="text-typography-900">
                  Смена пароля
                </Heading>

                {isChangingPassword ? (
                  <VStack space="md">
                    <Text className="text-sm text-typography-500">
                      Введите текущий пароль и новый. Если не помните текущий — выйдите из аккаунта
                      и воспользуйтесь «Забыли пароль?» на экране входа.
                    </Text>

                    <FormInputField
                      control={passwordControl}
                      name="currentPassword"
                      label="Текущий пароль"
                      transformValue={sanitizePasswordInput}
                      inputProps={{
                        placeholder: 'Введите текущий пароль',
                        secureTextEntry: true,
                        autoCapitalize: 'none',
                        autoCorrect: false,
                        textContentType: 'password',
                      }}
                    />

                    <FormInputField
                      control={passwordControl}
                      name="newPassword"
                      label="Новый пароль"
                      helperText={PASSWORD_REQUIREMENTS_HINT}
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
                      disabled={
                        passwordLoading ||
                        !currentPasswordValue?.trim() ||
                        !newPasswordValue?.trim() ||
                        !passwordRepeatValue?.trim()
                      }
                    >
                      <ButtonText>{passwordLoading ? 'Сохраняем...' : 'Сменить пароль'}</ButtonText>
                    </Button>

                    <Button
                      size="md"
                      variant="outline"
                      action="secondary"
                      onPress={closePasswordChangeForm}
                      disabled={passwordLoading}
                    >
                      <ButtonText>Отмена</ButtonText>
                    </Button>
                  </VStack>
                ) : (
                  <Button
                    size="md"
                    variant="outline"
                    action="primary"
                    onPress={openPasswordChangeForm}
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
      </KeyboardAwareScreen>

      <AvatarFullscreenModal
        avatarLetter={data?.avatarLetter ?? 'A'}
        avatarUrl={avatarUrl}
        isVisible={isAvatarFullscreenVisible}
        onClose={() => {
          setIsAvatarFullscreenVisible(false);
        }}
      />
    </SafeAreaView>
  );
}
