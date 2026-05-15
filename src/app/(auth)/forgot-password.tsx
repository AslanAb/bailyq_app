import { Link, router } from 'expo-router';
import { useState } from 'react';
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
import { emailSchema } from '@/src/lib/form-validation';
import { supabase } from '@/src/lib/supabase';
import { showErrorToast, showSuccessToast } from '@/src/lib/toast';

const forgotPasswordSchema = yup
  .object({
    email: emailSchema,
  })
  .required();

type ForgotPasswordFormValues = yup.InferType<typeof forgotPasswordSchema>;

export default function ForgotPasswordScreen() {
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const { control, handleSubmit } = useForm<ForgotPasswordFormValues>({
    defaultValues: {
      email: '',
    },
    resolver: yupResolver(forgotPasswordSchema),
  });

  const handleResetPassword = handleSubmit(async ({ email }) => {
    try {
      setLoading(true);
      setSuccessMessage('');

      const trimmedEmail = email.trim();
      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail);

      if (error) {
        showErrorToast({
          text1: 'Ошибка',
          text2: error.message,
        });
        return;
      }

      const message = 'Мы отправили ссылку для сброса пароля на вашу почту.';
      setSuccessMessage(message);
      showSuccessToast({
        text1: 'Письмо отправлено',
        text2: message,
      });
      router.push({
        pathname: '/reset-password',
        params: {
          email: trimmedEmail,
        },
      });
    } finally {
      setLoading(false);
    }
  });

  return (
    <SafeAreaView className="flex-1 bg-background-0">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <Box className="flex-1 justify-center px-6">
          <Box className="w-full self-center rounded-2xl border border-outline-200 bg-background-50 p-6">
            <VStack space="lg">
              <VStack space="xs">
                <Heading size="2xl" className="text-typography-900">
                  Забыли пароль?
                </Heading>
                <Text className="text-typography-500">
                  Введите email, и мы отправим код для создания нового пароля.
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

              <Button size="lg" action="primary" onPress={handleResetPassword} disabled={loading}>
                <ButtonText>{loading ? 'Отправляем...' : 'Отправить код'}</ButtonText>
              </Button>

              {!!successMessage && (
                <Text className="text-center text-success-600">{successMessage}</Text>
              )}

              <Box className="items-center">
                <Text className="text-typography-500">
                  Вспомнили пароль?{' '}
                  <Link href="/" asChild>
                    <Text className="text-primary-600">Вернуться ко входу</Text>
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
