import { router } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { yupResolver } from '@hookform/resolvers/yup';
import * as yup from 'yup';

import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { AuthButton } from '@/src/components/auth/auth-button';
import { AuthField } from '@/src/components/auth/auth-field';
import { AuthScreen } from '@/src/components/auth/auth-screen';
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

      const message = 'Мы отправили код для сброса пароля на вашу почту.';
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

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }

    router.replace('/login');
  };

  return (
    <AuthScreen
      scrollable
      onBack={handleBack}
      footer={
        <AuthButton
          label={loading ? 'Отправляем...' : 'Отправить код'}
          loading={loading}
          onPress={handleResetPassword}
        />
      }
    >
      <View style={{ flex: 1, justifyContent: 'center', paddingBottom: 16 }}>
        <VStack space="xl">
        <Text className="text-sm text-typography-600">
          Введите email, и мы отправим код для создания нового пароля.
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

        {!!successMessage && <Text className="text-sm text-success-500">{successMessage}</Text>}
        </VStack>
      </View>
    </AuthScreen>
  );
}
