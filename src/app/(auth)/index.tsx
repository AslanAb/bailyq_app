import { yupResolver } from '@hookform/resolvers/yup';
import { Link, router } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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
import { getUserFacingErrorMessage } from '@/src/lib/user-facing-errors';

const loginSchema = yup
  .object({
    email: emailSchema,
    password: yup.string().required('Введите пароль.'),
  })
  .required();

type LoginFormValues = yup.InferType<typeof loginSchema>;

export default function LoginScreen() {
  const [loading, setLoading] = useState(false);
  const { control, handleSubmit } = useForm<LoginFormValues>({
    defaultValues: {
      email: '',
      password: '',
    },
    resolver: yupResolver(loginSchema),
  });

  const handleLogin = handleSubmit(async ({ email, password }) => {
    try {
      setLoading(true);

      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        const message = getUserFacingErrorMessage(error) ?? error.message;

        if (message.toLowerCase().includes('email not confirmed')) {
          router.push({
            pathname: '/verify-email',
            params: {
              email: email.trim(),
            },
          });
          showErrorToast({
            text1: 'Подтвердите email',
            text2: 'Введите код из письма, чтобы войти в приложение.',
          });
          return;
        }

        showErrorToast({
          text1: 'Ошибка входа',
          text2: message,
        });
        return;
      }

      showSuccessToast({
        text1: 'Успешный вход',
        text2: 'Открываем приложение.',
      });
      router.replace('/transactions');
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
                  Вход
                </Heading>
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
                name="password"
                label="Пароль"
                inputProps={{
                  placeholder: 'Введите пароль',
                  secureTextEntry: true,
                  autoCapitalize: 'none',
                  autoCorrect: false,
                }}
              />

              <Button size="lg" action="primary" onPress={handleLogin} disabled={loading}>
                <ButtonText>{loading ? 'Входим...' : 'Войти'}</ButtonText>
              </Button>

              <Box className="items-center">
                <Link href="/forgot-password" asChild>
                  <Text className="text-primary-600">Забыли пароль?</Text>
                </Link>
              </Box>

              <Box className="items-center">
                <Text className="text-typography-500">
                  Нет аккаунта?{' '}
                  <Link href="/register" asChild>
                    <Text className="text-primary-600">Зарегистрироваться</Text>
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
