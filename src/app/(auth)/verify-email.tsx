import { Link, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';

import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { FormInputField } from '@/src/components/form-input-field';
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

const RESEND_COOLDOWN_SECONDS = 60;

export default function VerifyEmailScreen() {
  const params = useLocalSearchParams<{ email?: string; sent?: string }>();
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(() =>
    params.sent === '1' ? RESEND_COOLDOWN_SECONDS : 0
  );
  const { control, handleSubmit, watch } = useForm<VerifyEmailFormValues>({
    defaultValues: {
      email: typeof params.email === 'string' ? params.email : '',
      code: '',
    },
    resolver: yupResolver(verifyEmailSchema),
  });
  const emailValue = watch('email');
  const codeValue = watch('code');

  useEffect(() => {
    if (resendCooldown <= 0) {
      return;
    }

    const timer = setTimeout(() => {
      setResendCooldown((seconds) => seconds - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [resendCooldown]);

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

    if (resendCooldown > 0) {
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
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background-0">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <Box className="flex-1 justify-center px-6 py-8">
          <Box className="w-full self-center rounded-2xl border border-outline-200 bg-background-50 p-6">
            <VStack space="lg">
              <VStack space="xs">
                <Heading size="2xl" className="text-typography-900">
                  Подтверждение email
                </Heading>
                <Text className="text-typography-500">
                  Мы отправили код на вашу почту. Введите его, чтобы завершить регистрацию.
                </Text>
              </VStack>

              <FormInputField
                control={control}
                name="email"
                label="Email"
                inputProps={{
                  placeholder: 'you@example.com',
                  keyboardType: 'email-address',
                  autoCapitalize: 'none',
                  autoCorrect: false,
                }}
              />

              <FormInputField
                control={control}
                name="code"
                label="Код из письма"
                inputProps={{
                  placeholder: 'Введите код',
                  keyboardType: 'number-pad',
                  autoCapitalize: 'none',
                  autoCorrect: false,
                  maxLength: 8,
                }}
              />

              <Button
                size="lg"
                action="primary"
                onPress={handleVerifyEmail}
                disabled={loading || !emailValue?.trim() || !codeValue?.trim()}
              >
                <ButtonText>{loading ? 'Проверяем...' : 'Подтвердить email'}</ButtonText>
              </Button>

              <Button
                size="lg"
                variant="outline"
                action="secondary"
                onPress={handleResendCode}
                disabled={resendLoading || resendCooldown > 0 || !emailValue?.trim()}
              >
                <ButtonText>
                  {resendLoading
                    ? 'Отправляем...'
                    : resendCooldown > 0
                      ? `Отправить снова (${resendCooldown} с)`
                      : 'Отправить код снова'}
                </ButtonText>
              </Button>

              <Box className="items-center">
                <Text className="text-typography-500">
                  Уже подтвердили?{' '}
                  <Link href="/" asChild>
                    <Text className="text-primary-600">Войти</Text>
                  </Link>
                </Text>
              </Box>
            </VStack>
          </Box>
        </Box>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
