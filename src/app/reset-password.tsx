import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';

import { VStack } from '@/components/ui/vstack';
import { AuthButton } from '@/src/components/auth/auth-button';
import { AuthDialogueHeader } from '@/src/components/auth/auth-dialogue-header';
import { AuthField } from '@/src/components/auth/auth-field';
import { AuthOtpInput } from '@/src/components/auth/auth-otp-input';
import { AuthScreen } from '@/src/components/auth/auth-screen';
import { useResendCooldown } from '@/src/hooks/use-resend-cooldown';
import {
  emailSchema,
  PASSWORD_REQUIREMENTS_HINT,
  passwordSchema,
  sanitizePasswordInput,
} from '@/src/lib/form-validation';
import { updateUserPassword } from '@/src/lib/auth-user-update';
import { supabase } from '@/src/lib/supabase';
import { showErrorToast, showSuccessToast } from '@/src/lib/toast';
import { getUserFacingErrorMessage } from '@/src/lib/user-facing-errors';

const zhanekoUpset = require('@/assets/images/zhaneko/upset.png');

const RESET_CODE_LENGTH = 8;

const resetPasswordSchema = yup
  .object({
    email: emailSchema,
    code: yup
      .string()
      .trim()
      .required('Введите код из письма.')
      .matches(/^\d{8}$/, 'Введите 8-значный код из письма.'),
    newPassword: passwordSchema.label('Пароль'),
    passwordRepeat: yup
      .string()
      .required('Повторите новый пароль.')
      .oneOf([yup.ref('newPassword')], 'Пароли не совпадают.'),
  })
  .required();

type ResetPasswordFormValues = yup.InferType<typeof resetPasswordSchema>;

export default function ResetPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const { isResendDisabled, restartCooldown, getResendLabel } = useResendCooldown({
    startImmediately: true,
  });
  const { control, handleSubmit, reset, watch } = useForm<ResetPasswordFormValues>({
    defaultValues: {
      email: typeof params.email === 'string' ? params.email : '',
      code: '',
      newPassword: '',
      passwordRepeat: '',
    },
    resolver: yupResolver(resetPasswordSchema),
  });
  const emailValue = watch('email');
  const codeValue = watch('code');
  const newPasswordValue = watch('newPassword');
  const passwordRepeatValue = watch('passwordRepeat');

  const handleResetPassword = handleSubmit(async ({ email, code, newPassword }) => {
    try {
      setPasswordLoading(true);

      const { error: verifyError } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: code.trim(),
        type: 'recovery',
      });

      if (verifyError) {
        showErrorToast({
          text1: 'Ошибка',
          text2: verifyError.message,
        });
        return;
      }

      const { error } = await updateUserPassword(newPassword);

      if (error) {
        showErrorToast({
          text1: 'Ошибка',
          text2: getUserFacingErrorMessage(error) ?? error.message,
        });
        return;
      }

      reset({
        email: email.trim(),
        code: '',
        newPassword: '',
        passwordRepeat: '',
      });
      showSuccessToast({
        text1: 'Готово',
        text2: 'Пароль обновлен. Теперь можно войти в приложение.',
      });
      router.replace('/transactions');
    } catch (error) {
      showErrorToast({
        text1: 'Ошибка',
        text2: getUserFacingErrorMessage(error) ?? 'Не удалось обновить пароль.',
      });
    } finally {
      setPasswordLoading(false);
    }
  });

  const handleResendCode = async () => {
    const trimmedEmail = emailValue?.trim();

    if (!trimmedEmail) {
      showErrorToast({
        text1: 'Ошибка',
        text2: 'Введите email, чтобы отправить код повторно.',
      });
      return;
    }

    if (isResendDisabled) {
      return;
    }

    try {
      setResendLoading(true);

      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail);

      if (error) {
        showErrorToast({
          text1: 'Ошибка',
          text2: getUserFacingErrorMessage(error) ?? error.message,
        });
        return;
      }

      showSuccessToast({
        text1: 'Код отправлен',
        text2: 'Проверьте почту и введите новый код.',
      });
      restartCooldown();
    } finally {
      setResendLoading(false);
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/forgot-password');
  };

  const isSubmitDisabled =
    passwordLoading ||
    !emailValue?.trim() ||
    codeValue.trim().length < RESET_CODE_LENGTH ||
    !newPasswordValue?.trim() ||
    !passwordRepeatValue?.trim();

  return (
    <AuthScreen
      scrollable
      onBack={handleBack}
      footer={
        <>
          <AuthButton
            label={passwordLoading ? 'Сохраняем...' : 'Сохранить новый пароль'}
            loading={passwordLoading}
            disabled={isSubmitDisabled}
            onPress={handleResetPassword}
          />
          <AuthButton
            label={getResendLabel({
              idleLabel: 'Отправить код снова',
              cooldownLabel: 'Отправить снова через',
              loadingLabel: 'Отправляем...',
              loading: resendLoading,
            })}
            variant="secondary"
            loading={resendLoading}
            disabled={isResendDisabled || resendLoading || !emailValue?.trim()}
            onPress={handleResendCode}
          />
        </>
      }
    >
      <View style={{ paddingBottom: 16 }}>
        <AuthDialogueHeader
          question="Я отправила код на твою почту. Введи его и придумай новый пароль."
          characterImage={zhanekoUpset}
        />

        <VStack space="xl">
          <AuthField
            control={control}
            name="email"
            label="Email"
            inputProps={{
              placeholder: 'Email',
              keyboardType: 'email-address',
              autoCapitalize: 'none',
              autoCorrect: false,
              textContentType: 'emailAddress',
            }}
          />

          <AuthOtpInput
            control={control}
            name="code"
            label="Код из письма"
            length={RESET_CODE_LENGTH}
          />

          <AuthField
            control={control}
            name="newPassword"
            label="Новый пароль"
            helperText={PASSWORD_REQUIREMENTS_HINT}
            transformValue={sanitizePasswordInput}
            inputProps={{
              placeholder: 'Password',
              secureTextEntry: true,
              autoCapitalize: 'none',
              autoCorrect: false,
              textContentType: 'newPassword',
            }}
          />

          <AuthField
            control={control}
            name="passwordRepeat"
            label="Повторите пароль"
            transformValue={sanitizePasswordInput}
            inputProps={{
              placeholder: 'Password',
              secureTextEntry: true,
              autoCapitalize: 'none',
              autoCorrect: false,
              textContentType: 'password',
            }}
          />
        </VStack>
      </View>
    </AuthScreen>
  );
}
