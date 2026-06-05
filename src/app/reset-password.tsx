import { Link, router, useLocalSearchParams } from 'expo-router';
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
import { emailSchema, PASSWORD_REQUIREMENTS_HINT, passwordSchema, sanitizePasswordInput } from '@/src/lib/form-validation';
import { updateUserPassword } from '@/src/lib/auth-user-update';
import { supabase } from '@/src/lib/supabase';
import { showErrorToast, showSuccessToast } from '@/src/lib/toast';
import { getUserFacingErrorMessage } from '@/src/lib/user-facing-errors';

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
                  Новый пароль
                </Heading>
                <Text className="text-typography-500">
                  Введите email, код из письма и создайте новый пароль.
                </Text>
              </VStack>

              <VStack space="md">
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
                    placeholder: 'Введите 8-значный код',
                    keyboardType: 'number-pad',
                    autoCapitalize: 'none',
                    autoCorrect: false,
                    maxLength: 8,
                  }}
                />

                <FormInputField
                  control={control}
                  name="newPassword"
                  label="Новый пароль"
                  helperText={PASSWORD_REQUIREMENTS_HINT}
                  transformValue={sanitizePasswordInput}
                  inputProps={{
                    placeholder: 'Введите новый пароль',
                    secureTextEntry: true,
                    autoCapitalize: 'none',
                    autoCorrect: false,
                    textContentType: 'newPassword',
                  }}
                />

                <FormInputField
                  control={control}
                  name="passwordRepeat"
                  label="Повторите пароль"
                  transformValue={sanitizePasswordInput}
                  inputProps={{
                    placeholder: 'Повторите новый пароль',
                    secureTextEntry: true,
                    autoCapitalize: 'none',
                    autoCorrect: false,
                    textContentType: 'password',
                  }}
                />

                <Button
                  size="lg"
                  action="primary"
                  onPress={handleResetPassword}
                  disabled={
                    passwordLoading ||
                    !emailValue?.trim() ||
                    !codeValue?.trim() ||
                    !newPasswordValue?.trim() ||
                    !passwordRepeatValue?.trim()
                  }
                >
                  <ButtonText>{passwordLoading ? 'Сохраняем...' : 'Сохранить новый пароль'}</ButtonText>
                </Button>

                <Box className="items-center">
                  <Text className="text-typography-500">
                    Не пришел код?{' '}
                    <Link href="/forgot-password" asChild>
                      <Text className="text-primary-600">Отправить снова</Text>
                    </Link>
                  </Text>
                </Box>
              </VStack>
            </VStack>
          </Box>
        </Box>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
