import { yupResolver } from '@hookform/resolvers/yup';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import * as yup from 'yup';

import { VStack } from '@/components/ui/vstack';
import { AuthButton } from '@/src/components/auth/auth-button';
import { AuthDialogueHeader } from '@/src/components/auth/auth-dialogue-header';
import { AuthField } from '@/src/components/auth/auth-field';
import { AuthOtpInput } from '@/src/components/auth/auth-otp-input';
import { AuthScreen } from '@/src/components/auth/auth-screen';
import { useResendCooldown } from '@/src/hooks/use-resend-cooldown';
import { emailOtpCodeSchema, emailSchema, EMAIL_OTP_LENGTH } from '@/src/lib/form-validation';
import { supabase } from '@/src/lib/supabase';
import { showErrorToast, showSuccessToast } from '@/src/lib/toast';
import { getUserFacingErrorMessage } from '@/src/lib/user-facing-errors';

const verifyEmailSchema = yup
  .object({
    email: emailSchema,
    code: emailOtpCodeSchema,
  })
  .required();

type VerifyEmailFormValues = yup.InferType<typeof verifyEmailSchema>;

export default function VerifyEmailScreen() {
  const params = useLocalSearchParams<{ email?: string; sent?: string | string[] }>();
  const sentParam = Array.isArray(params.sent) ? params.sent[0] : params.sent;
  const wasCodeJustSent = sentParam === '1';
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const { cooldown, isResendDisabled, restartCooldown, getResendLabel } = useResendCooldown({
    startImmediately: wasCodeJustSent,
  });
  const { control, handleSubmit, watch } = useForm<VerifyEmailFormValues>({
    defaultValues: {
      email: typeof params.email === 'string' ? params.email : '',
      code: '',
    },
    resolver: yupResolver(verifyEmailSchema),
  });
  const emailValue = watch('email');
  const codeValue = watch('code');

  const handleVerifyEmail = handleSubmit(async ({ email, code }) => {
    try {
      setLoading(true);

      const trimmedEmail = email.trim();
      const { error } = await supabase.auth.verifyOtp({
        email: trimmedEmail,
        token: code.trim(),
        type: 'signup',
      });

      if (error) {
        showErrorToast({
          text1: 'Ошибка',
          text2: getUserFacingErrorMessage(error) ?? error.message,
        });
        return;
      }

      showSuccessToast({
        text1: 'Готово',
        text2: 'Email подтверждён. Добро пожаловать!',
      });
      router.replace('/transactions');
    } finally {
      setLoading(false);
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

    if (cooldown > 0 || resendLoading) {
      return;
    }

    try {
      setResendLoading(true);

      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: trimmedEmail,
      });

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

    router.replace('/register');
  };

  return (
    <AuthScreen
      scrollable
      onBack={handleBack}
      footer={
        <>
          <AuthButton
            label={loading ? 'Проверяем...' : 'Подтвердить email'}
            loading={loading}
            disabled={!emailValue?.trim() || codeValue.trim().length < EMAIL_OTP_LENGTH}
            onPress={handleVerifyEmail}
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
          fitContent
          question="Я отправила код на твою почту. Введи его, чтобы завершить регистрацию."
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
            length={EMAIL_OTP_LENGTH}
          />
        </VStack>
      </View>
    </AuthScreen>
  );
}
