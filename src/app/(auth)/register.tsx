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
import { emailSchema, PASSWORD_REQUIREMENTS_HINT, passwordSchema, sanitizePasswordInput } from '@/src/lib/form-validation';
import { supabase } from '@/src/lib/supabase';

const registerSchema = yup
  .object({
    email: emailSchema,
    password: passwordSchema,
    passwordRepeat: yup
      .string()
      .required('Повторите пароль.')
      .oneOf([yup.ref('password')], 'Пароли не совпадают.'),
  })
  .required();

type RegisterFormValues = yup.InferType<typeof registerSchema>;

export default function RegisterScreen() {
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const { control, handleSubmit } = useForm<RegisterFormValues>({
    defaultValues: {
      email: '',
      password: '',
      passwordRepeat: '',
    },
    resolver: yupResolver(registerSchema),
  });

  const handleRegister = handleSubmit(async ({ email, password }) => {
    try {
      setLoading(true);
      setErrorMessage('');

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      if (data.user?.identities?.length === 0) {
        setErrorMessage('Аккаунт с этим email уже зарегистрирован. Войдите или восстановите пароль.');
        return;
      }

      if (data.session) {
        router.replace('/transactions');
        return;
      }

      router.push({
        pathname: '/verify-email',
        params: {
          email: email.trim(),
          sent: '1',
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
        <Box className="flex-1 justify-center px-6 py-8">
          <Box className="w-full self-center rounded-2xl border border-outline-200 bg-background-50 p-6">
            <VStack space="lg">
              <VStack space="xs">
                <Heading size="2xl" className="text-typography-900">
                  Регистрация
                </Heading>
                <Text className="text-typography-500">
                  Создайте аккаунт, чтобы начать пользоваться приложением.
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
                name="password"
                label="Пароль"
                helperText={PASSWORD_REQUIREMENTS_HINT}
                transformValue={sanitizePasswordInput}
                inputProps={{
                  placeholder: 'Введите пароль',
                  secureTextEntry: true,
                  autoCapitalize: 'none',
                  autoCorrect: false,
                  textContentType: 'newPassword',
                }}
              />

              <FormInputField
                control={control}
                name="passwordRepeat"
                label="Повтор пароля"
                transformValue={sanitizePasswordInput}
                inputProps={{
                  placeholder: 'Повторите пароль',
                  secureTextEntry: true,
                  autoCapitalize: 'none',
                  autoCorrect: false,
                }}
              />

              <Button size="lg" action="primary" onPress={handleRegister} disabled={loading}>
                <ButtonText>
                  {loading ? 'Создаём аккаунт...' : 'Зарегистрироваться'}
                </ButtonText>
              </Button>

              {!!errorMessage && (
                <Text className="text-center text-error-600">{errorMessage}</Text>
              )}

              <Box className="items-center">
                <Text className="text-typography-500">
                  Уже есть аккаунт?{' '}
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
