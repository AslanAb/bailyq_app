import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';

import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { AuthButton } from '@/src/components/auth/auth-button';
import { AuthField } from '@/src/components/auth/auth-field';
import { AuthOtpInput } from '@/src/components/auth/auth-otp-input';
import { AuthScreen } from '@/src/components/auth/auth-screen';
import { useResendCooldown } from '@/src/hooks/use-resend-cooldown';
import { emailOtpCodeSchema, emailSchema } from '@/src/lib/form-validation';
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
  const params = useLocalSearchParams<{ email?: string; sent?: string }>();
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const { isResendDisabled, restartCooldown, getResendLabel } = useResendCooldown({
    startImmediately: true,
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

    if (isResendDisabled) {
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
      centerContent
      onBack={handleBack}
      footer={
        <>
          <AuthButton
            label={loading ? 'Проверяем...' : 'Подтвердить email'}
            loading={loading}
            disabled={!emailValue?.trim() || codeValue.trim().length < 6}
            onPress={handleVerifyEmail}
          />
          <AuthButton
            label={getResendLabel({
              idleLabel: 'Отправить код снова',
              loadingLabel: 'Отправляем...',
              loading: resendLoading,
            })}
            variant="secondary"
            loading={resendLoading}
            disabled={isResendDisabled || !emailValue?.trim()}
            onPress={handleResendCode}
          />
        </>
      }
    >
      <View style={{ paddingBottom: 16 }}>
        <VStack space="xl">
        <Text className="text-sm text-typography-600">
          Мы отправили код на вашу почту. Введите его, чтобы завершить регистрацию.
        </Text>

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

        <AuthOtpInput control={control} name="code" label="Код из письма" />
        </VStack>
      </View>
    </AuthScreen>
  );
}
