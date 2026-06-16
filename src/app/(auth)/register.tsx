import { yupResolver } from '@hookform/resolvers/yup';
import { router } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import * as yup from 'yup';

import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { AuthButton } from '@/src/components/auth/auth-button';
import { AuthField } from '@/src/components/auth/auth-field';
import { RegisterDialogueHeader } from '@/src/components/auth/register-dialogue-header';
import { AuthScreen } from '@/src/components/auth/auth-screen';
import {
  emailSchema,
  PASSWORD_REQUIREMENTS_HINT,
  passwordSchema,
  sanitizePasswordInput,
} from '@/src/lib/form-validation';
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
  const { control, handleSubmit, watch } = useForm<RegisterFormValues>({
    defaultValues: {
      email: '',
      password: '',
      passwordRepeat: '',
    },
    resolver: yupResolver(registerSchema),
  });

  const emailValue = watch('email');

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
        <AuthButton
          label={loading ? 'Создаём аккаунт...' : 'Создать аккаунт'}
          loading={loading}
          onPress={handleRegister}
        />
      }
    >
      <View style={{ paddingBottom: 16 }}>
        <RegisterDialogueHeader emailValue={emailValue} />

        <VStack space="xl">
        <AuthField
          control={control}
          name="email"
          showLabel={false}
          inputProps={{
            placeholder: 'Email',
            keyboardType: 'email-address',
            autoCapitalize: 'none',
            autoCorrect: false,
            textContentType: 'emailAddress',
          }}
        />

        <AuthField
          control={control}
          name="password"
          label="Пароль"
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

        {!!errorMessage && <Text className="text-sm text-error-500">{errorMessage}</Text>}
        </VStack>
      </View>
    </AuthScreen>
  );
}
