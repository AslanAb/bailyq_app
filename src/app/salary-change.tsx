import Ionicons from '@expo/vector-icons/Ionicons';
import { yupResolver } from '@hookform/resolvers/yup';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useForm } from 'react-hook-form';
import * as yup from 'yup';

import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { FormInputField } from '@/src/components/form-input-field';
import { useCreateSalaryHistoryMutation } from '@/src/features/salary-history/salary-history.mutations';
import { showErrorToast, showSuccessToast } from '@/src/lib/toast';

const salaryChangeSchema = yup
  .object({
    amount: yup
      .string()
      .trim()
      .required('Введите сумму зарплаты.')
      .test('is-number', 'Введите корректную сумму.', (value) => {
        if (!value) {
          return false;
        }

        return Number.isFinite(Number(value));
      })
      .test('is-positive', 'Сумма должна быть больше нуля.', (value) => {
        if (!value) {
          return false;
        }

        return Number(value) > 0;
      }),
    effectiveFromMonth: yup
      .string()
      .trim()
      .required('Введите дату начала действия.')
      .matches(/^\d{4}-\d{2}-\d{2}$/, 'Используйте формат ГГГГ-ММ-ДД.')
      .test(
        'first-day-of-month',
        'Укажите первое число месяца, например 2026-05-01.',
        (value) => !value || value.endsWith('-01')
      ),
    payoutDayFrom: yup
      .string()
      .trim()
      .required('Введите день начала диапазона.')
      .test('is-day', 'Введите день от 1 до 31.', (value) => {
        if (!value) {
          return false;
        }

        const day = Number(value);
        return Number.isInteger(day) && day >= 1 && day <= 31;
      }),
    payoutDayTo: yup
      .string()
      .trim()
      .required('Введите день конца диапазона.')
      .test('is-day', 'Введите день от 1 до 31.', (value) => {
        if (!value) {
          return false;
        }

        const day = Number(value);
        return Number.isInteger(day) && day >= 1 && day <= 31;
      })
      .test('range-order', 'Конец диапазона не может быть раньше начала.', function (value) {
        if (!value) {
          return false;
        }

        const payoutDayFrom = Number(this.parent.payoutDayFrom);
        const payoutDayTo = Number(value);

        if (!Number.isInteger(payoutDayFrom) || !Number.isInteger(payoutDayTo)) {
          return true;
        }

        return payoutDayTo >= payoutDayFrom;
      }),
    comment: yup.string().trim().max(300, 'Комментарий должен быть не длиннее 300 символов.'),
  })
  .required();

type SalaryChangeFormValues = yup.InferType<typeof salaryChangeSchema>;

function keepOnlyDigits(value: string) {
  return value.replace(/\D/g, '');
}

function sanitizeDateInput(value: string) {
  return value.replace(/[^\d-]/g, '').slice(0, 10);
}

export default function SalaryChangeScreen() {
  const createSalaryHistoryMutation = useCreateSalaryHistoryMutation();
  const { control, handleSubmit } = useForm<SalaryChangeFormValues>({
    defaultValues: {
      amount: '',
      effectiveFromMonth: '',
      payoutDayFrom: '',
      payoutDayTo: '',
      comment: '',
    },
    resolver: yupResolver(salaryChangeSchema),
  });

  useEffect(() => {
    if (createSalaryHistoryMutation.error) {
      showErrorToast({
        text1: 'Ошибка',
        text2: createSalaryHistoryMutation.error.message,
      });
    }
  }, [createSalaryHistoryMutation.error]);

  const handleSaveSalaryChange = handleSubmit(async (values) => {
    await createSalaryHistoryMutation.mutateAsync({
      amount: Number(values.amount),
      effectiveFromMonth: values.effectiveFromMonth.trim(),
      payoutDayFrom: Number(values.payoutDayFrom),
      payoutDayTo: Number(values.payoutDayTo),
      comment: values.comment.trim() || null,
    });

    showSuccessToast({
      text1: 'Готово',
      text2: 'Изменение по зарплате сохранено.',
    });

    router.replace('/income');
  });

  return (
    <SafeAreaView className="flex-1 bg-background-0">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: 24,
            paddingTop: 24,
            paddingBottom: 96,
          }}
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <VStack space="lg">
            <Box className="flex-row items-center justify-between">
              <Pressable onPress={() => router.back()} className="h-10 w-10 items-center justify-center">
                <Ionicons name="arrow-back" size={22} color="#111827" />
              </Pressable>

              <Heading size="lg" className="text-center text-typography-900">
                Изменения по зарплате
              </Heading>

              <Box className="h-10 w-10" />
            </Box>

            <Box className="rounded-3xl border border-outline-200 bg-background-50 px-5 py-5">
              <VStack space="lg">
                <Text className="text-sm text-typography-500">
                  Заполните поля для новой записи в истории зарплаты.
                </Text>

                <FormInputField
                  control={control}
                  name="amount"
                  label="Сумма"
                  helperText="Укажите сумму зарплаты в тенге."
                  transformValue={keepOnlyDigits}
                  inputProps={{
                    keyboardType: 'numeric',
                    placeholder: '650000',
                    returnKeyType: 'next',
                  }}
                />

                <FormInputField
                  control={control}
                  name="effectiveFromMonth"
                  label="Дата начала действия"
                  helperText="Используйте первое число месяца в формате ГГГГ-ММ-ДД."
                  transformValue={sanitizeDateInput}
                  inputProps={{
                    placeholder: '2026-05-01',
                    autoCapitalize: 'none',
                    autoCorrect: false,
                    returnKeyType: 'next',
                  }}
                />

                <FormInputField
                  control={control}
                  name="payoutDayFrom"
                  label="День выплаты от"
                  helperText="Первый день диапазона выплаты."
                  transformValue={keepOnlyDigits}
                  inputProps={{
                    keyboardType: 'numeric',
                    placeholder: '1',
                    returnKeyType: 'next',
                  }}
                />

                <FormInputField
                  control={control}
                  name="payoutDayTo"
                  label="День выплаты до"
                  helperText="Последний день диапазона выплаты."
                  transformValue={keepOnlyDigits}
                  inputProps={{
                    keyboardType: 'numeric',
                    placeholder: '10',
                    returnKeyType: 'next',
                  }}
                />

                <FormInputField
                  control={control}
                  name="comment"
                  label="Комментарий"
                  helperText="Необязательно. Можно оставить пояснение по изменению."
                  inputProps={{
                    placeholder: 'Например: повышение с июля',
                    multiline: true,
                    numberOfLines: 4,
                    textAlignVertical: 'top',
                  }}
                />

                <Button
                  size="lg"
                  action="primary"
                  onPress={handleSaveSalaryChange}
                  disabled={createSalaryHistoryMutation.isPending}
                >
                  <ButtonText>
                    {createSalaryHistoryMutation.isPending ? 'Сохраняем...' : 'Сохранить'}
                  </ButtonText>
                </Button>
              </VStack>
            </Box>
          </VStack>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
