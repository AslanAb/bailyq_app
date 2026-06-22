import { yupResolver } from '@hookform/resolvers/yup';
import { Link, router } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import * as yup from 'yup';

import { Box } from '@/components/ui/box';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { AuthButton } from '@/src/components/auth/auth-button';
import { AuthDialogueHeader } from '@/src/components/auth/auth-dialogue-header';
import { AuthField } from '@/src/components/auth/auth-field';
import { AuthScreen } from '@/src/components/auth/auth-screen';
import { emailSchema } from '@/src/lib/form-validation';
import { supabase } from '@/src/lib/supabase';
import { showErrorToast, showSuccessToast } from '@/src/lib/toast';
import { getUserFacingErrorMessage, isInvalidLoginCredentialsError } from '@/src/lib/user-facing-errors';
import { ZhanekoColors } from '@/src/theme/colors';
import { interFont } from '@/src/theme/typography';

const zhanekoUpset = require('@/assets/images/zhaneko/upset.png');

const loginSchema = yup
  .object({
    email: emailSchema,
    password: yup.string().required('Введите пароль.'),
  })
  .required();

type LoginFormValues = yup.InferType<typeof loginSchema>;

export default function LoginScreen() {
  const [loading, setLoading] = useState(false);
  const [wrongPasswordPrompt, setWrongPasswordPrompt] = useState(false);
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

        if (isInvalidLoginCredentialsError(error)) {
          setWrongPasswordPrompt(true);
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

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/');
  };

  return (
    <AuthScreen
      scrollable
      onBack={handleBack}
      footer={
        <AuthButton label={loading ? 'Входим...' : 'Войти'} loading={loading} onPress={handleLogin} />
      }
    >
      <View style={{ paddingBottom: 16 }}>
        <AuthDialogueHeader
          question="Ты же не забыл пароль?"
          followUpQuestion={wrongPasswordPrompt ? 'Ну же, вспоминай!' : undefined}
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

          <VStack space="md">
            <AuthField
              control={control}
              name="password"
              label="Пароль"
              inputProps={{
                placeholder: 'Password',
                secureTextEntry: true,
                autoCapitalize: 'none',
                autoCorrect: false,
                textContentType: 'password',
              }}
            />

            <Box className="items-start">
              <Link href="/forgot-password" asChild>
                <Text
                  style={{
                    color: ZhanekoColors.buttonPrimaryBg,
                    fontFamily: interFont('400'),
                    fontSize: 14,
                    fontWeight: '400',
                    lineHeight: 22,
                  }}
                >
                  Забыл пароль?
                </Text>
              </Link>
            </Box>
          </VStack>
        </VStack>
      </View>
    </AuthScreen>
  );
}
