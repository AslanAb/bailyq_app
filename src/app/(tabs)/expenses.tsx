import Feather from '@expo/vector-icons/Feather';
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { yupResolver } from '@hookform/resolvers/yup';
import { router } from 'expo-router';
import { useEffect, useCallback, useMemo, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as yup from 'yup';

import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { FormInputField } from '@/src/components/form-input-field';
import {
  getExpenseEntityBackgroundColor,
  getExpenseEntityColor,
  resolveObligationTypeIcon,
} from '@/src/features/expenses/expenses-category-ui';
import {
  useArchiveObligationMutation,
  useCreateObligationMutation,
  useUpdateObligationMutation,
} from '@/src/features/expenses/expenses.mutations';
import { useExpensesOverviewQuery } from '@/src/features/expenses/expenses.queries';
import { Obligation, ObligationType } from '@/src/features/expenses/expenses.types';
import { formatCurrency } from '@/src/lib/formatters';
import { showErrorToast, showSuccessToast } from '@/src/lib/toast';

const obligationSchema = yup
  .object({
    comment: yup.string().trim().max(300, 'Комментарий должен быть не длиннее 300 символов.'),
    name: yup.string().trim().required('Введите название нагрузки.'),
    obligationTypeId: yup.string().trim().required('Выберите вид обязательного платежа.'),
  })
  .required();

type ObligationFormValues = yup.InferType<typeof obligationSchema>;

function isNoDataError(error: Error) {
  const message = error.message.toLowerCase();

  return (
    message.includes('0 rows') ||
    message.includes('no rows') ||
    message.includes('json object requested') ||
    message.includes('multiple (or no) rows returned')
  );
}

function formatExpenseDate(value: string | null) {
  if (!value) {
    return 'Дата не указана';
  }

  const parsedDate = new Date(value);

  if (Number.isNaN(parsedDate.getTime())) {
    return 'Дата не указана';
  }

  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(parsedDate);
}

function ObligationTypeOption({
  isSelected,
  onPress,
  type,
}: {
  isSelected: boolean;
  onPress: () => void;
  type: ObligationType;
}) {
  const iconName = resolveObligationTypeIcon(type);
  const iconColor = getExpenseEntityColor(type);
  const iconBackgroundColor = getExpenseEntityBackgroundColor(type);

  return (
    <Pressable
      onPress={onPress}
      className="rounded-2xl border px-4 py-4"
      style={{
        borderColor: isSelected ? '#2563eb' : '#e5e7eb',
        backgroundColor: isSelected ? '#dbeafe' : '#ffffff',
      }}
    >
      <Box className="flex-row items-center">
        <Box
          className="mr-3 h-11 w-11 items-center justify-center rounded-2xl"
          style={{ backgroundColor: iconBackgroundColor }}
        >
          <Feather name={iconName} size={18} color={iconColor} />
        </Box>
        <Text className="flex-1 text-base text-typography-900">{type.name}</Text>
        {isSelected ? <Feather name="check" size={18} color="#2563eb" /> : null}
      </Box>
    </Pressable>
  );
}

export default function ExpensesScreen() {
  const { data, error, isLoading, isRefetching } = useExpensesOverviewQuery();
  const archiveObligationMutation = useArchiveObligationMutation();
  const createObligationMutation = useCreateObligationMutation();
  const updateObligationMutation = useUpdateObligationMutation();
  const createSheetRef = useRef<BottomSheetModal>(null);
  const typeSheetRef = useRef<BottomSheetModal>(null);
  const createSheetSnapPoints = useMemo(() => ['78%'], []);
  const typeSheetSnapPoints = useMemo(() => ['65%'], []);
  const editingObligationRef = useRef<Obligation | null>(null);
  const {
    control,
    formState: { errors },
    handleSubmit,
    reset,
    setValue,
    watch,
  } = useForm<ObligationFormValues>({
    defaultValues: {
      comment: '',
      name: '',
      obligationTypeId: '',
    },
    resolver: yupResolver(obligationSchema),
    shouldFocusError: true,
  });
  const selectedObligationTypeId = watch('obligationTypeId');
  const selectedObligationType = data?.obligationTypes.find((item) => item.id === selectedObligationTypeId) ?? null;

  useEffect(() => {
    if (error && !isNoDataError(error)) {
      Alert.alert('Ошибка', error.message);
    }
  }, [error]);

  useEffect(() => {
    if (createObligationMutation.error) {
      showErrorToast({
        text1: 'Ошибка',
        text2: createObligationMutation.error.message,
      });
    }
  }, [createObligationMutation.error]);

  useEffect(() => {
    if (updateObligationMutation.error) {
      showErrorToast({
        text1: 'Ошибка',
        text2: updateObligationMutation.error.message,
      });
    }
  }, [updateObligationMutation.error]);

  useEffect(() => {
    if (archiveObligationMutation.error) {
      showErrorToast({
        text1: 'Ошибка',
        text2: archiveObligationMutation.error.message,
      });
    }
  }, [archiveObligationMutation.error]);

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        pressBehavior="close"
      />
    ),
    []
  );

  const resetObligationForm = useCallback((obligation: Obligation | null = null) => {
    editingObligationRef.current = obligation;
    reset({
      comment: obligation?.comment ?? '',
      name: obligation?.name ?? '',
      obligationTypeId: obligation?.obligationTypeId ?? data?.obligationTypes[0]?.id ?? '',
    });
  }, [data?.obligationTypes, reset]);

  const openCreateObligationSheet = useCallback(() => {
    resetObligationForm();
    createSheetRef.current?.present();
  }, [resetObligationForm]);

  const openEditObligationSheet = useCallback(
    (obligation: Obligation) => {
      resetObligationForm(obligation);
      createSheetRef.current?.present();
    },
    [resetObligationForm]
  );

  const openTypeSheet = useCallback(() => {
    if (!data?.obligationTypes.length) {
      showErrorToast({
        text1: 'Нет типов нагрузок',
        text2: 'Сначала добавьте вид обязательного платежа в настройках расходов.',
      });
      return;
    }

    typeSheetRef.current?.present();
  }, [data?.obligationTypes.length]);

  const handleSelectObligationType = useCallback(
    (typeId: string) => {
      setValue('obligationTypeId', typeId, { shouldValidate: true });
      typeSheetRef.current?.dismiss();
    },
    [setValue]
  );

  const handleCreateOrUpdateObligation = handleSubmit(
    async (values) => {
      if (editingObligationRef.current) {
        await updateObligationMutation.mutateAsync({
          id: editingObligationRef.current.id,
          name: values.name,
          obligationTypeId: values.obligationTypeId,
          comment: values.comment.trim() || null,
        });
      } else {
        await createObligationMutation.mutateAsync({
          name: values.name,
          obligationTypeId: values.obligationTypeId,
          comment: values.comment.trim() || null,
        });
      }

      createSheetRef.current?.dismiss();
      showSuccessToast({
        text1: 'Готово',
        text2: editingObligationRef.current
          ? 'Нагрузка обновлена.'
          : 'Новая нагрузка добавлена.',
      });
    },
    () => {}
  );

  const isSubmitting =
    createObligationMutation.isPending ||
    updateObligationMutation.isPending ||
    archiveObligationMutation.isPending;

  const handleArchiveObligation = useCallback(() => {
    if (!editingObligationRef.current) {
      return;
    }

    Alert.alert('Удалить обязательный платеж?', 'Он останется в базе, но станет неактивным.', [
      {
        style: 'cancel',
        text: 'Отмена',
      },
      {
        style: 'destructive',
        text: 'Удалить',
        onPress: () => {
          void (async () => {
            await archiveObligationMutation.mutateAsync(editingObligationRef.current!.id);
            createSheetRef.current?.dismiss();
            showSuccessToast({
              text1: 'Готово',
              text2: 'Обязательный платеж стал неактивным.',
            });
          })();
        },
      },
    ]);
  }, [archiveObligationMutation]);

  return (
    <SafeAreaView className="flex-1 bg-background-0">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            paddingHorizontal: 24,
            paddingTop: 24,
            paddingBottom: 32,
          }}
          showsVerticalScrollIndicator={false}
        >
          <VStack space="lg">
            <VStack space="xs">
              <Box className="flex-row items-center justify-between">
                <Heading size="2xl" className="text-typography-900">
                  Расходы
                </Heading>
                <Pressable
                  onPress={() => router.push('/expenses-settings')}
                  className="h-10 w-10 items-center justify-center rounded-full bg-background-100"
                >
                  <Feather name="settings" size={18} color="#111827" />
                </Pressable>
              </Box>
              <Text className="text-sm text-typography-500">
                {isLoading
                  ? 'Загружаем расходы...'
                  : isRefetching
                    ? 'Обновляем расходы в фоне...'
                    : 'Здесь собраны ваши расходные операции и нагрузки.'}
              </Text>
            </VStack>

            <VStack space="md">
              <Heading size="lg" className="text-typography-900">
                Расходные операции
              </Heading>

              {data?.expenses.length ? (
                data.expenses.map((item) => (
                  <Box
                    key={item.id}
                    className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-4"
                  >
                    <VStack space="xs">
                      <Text className="text-base text-typography-900">{item.title}</Text>
                      <Heading size="lg" className="text-typography-900">
                        {formatCurrency(item.amount)}
                      </Heading>
                      <Text className="text-sm text-typography-500">
                        Дата: {formatExpenseDate(item.receivedDate)}
                      </Text>
                    </VStack>
                  </Box>
                ))
              ) : (
                <Box className="rounded-2xl border border-dashed border-outline-300 bg-background-50 px-5 py-5">
                  <Text className="text-sm text-typography-500">
                    Расходных операций пока нет.
                  </Text>
                </Box>
              )}
            </VStack>

            <VStack space="md">
              <Box className="flex-row items-center justify-between">
                <Heading size="lg" className="text-typography-900">
                  Обязательные платежи
                </Heading>
                <Button
                  size="sm"
                  action="primary"
                  onPress={openCreateObligationSheet}
                  disabled={!data?.obligationTypes.length}
                >
                  <ButtonText>Добавить нагрузку</ButtonText>
                </Button>
              </Box>

              {!data?.obligationTypes.length ? (
                <Text className="text-sm text-warning-700">
                  Нет доступных видов обязательных платежей. Добавьте их в настройках расходов.
                </Text>
              ) : null}

              {data?.obligations.length ? (
                data.obligations.map((item) => {
                  const obligationType = item.obligationType;
                  const iconName = resolveObligationTypeIcon(obligationType);
                  const iconColor = getExpenseEntityColor(obligationType);
                  const iconBackgroundColor = getExpenseEntityBackgroundColor(obligationType);

                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => openEditObligationSheet(item)}
                      className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-4"
                      style={{ opacity: item.isActive ? 1 : 0.55 }}
                    >
                      <Box className="flex-row items-center">
                        <Box
                          className="mr-3 h-12 w-12 items-center justify-center rounded-2xl"
                          style={{ backgroundColor: iconBackgroundColor }}
                        >
                          <Feather name={iconName} size={20} color={iconColor} />
                        </Box>
                        <VStack space="xs" className="flex-1">
                          <Text className="text-base font-medium text-typography-900">{item.name}</Text>
                          <Text className="text-sm text-typography-500">
                            {obligationType?.name || 'Тип не указан'}
                          </Text>
                          {item.comment ? (
                            <Text className="text-sm text-typography-500">{item.comment}</Text>
                          ) : null}
                        </VStack>
                      </Box>
                    </Pressable>
                  );
                })
              ) : (
                <Box className="rounded-2xl border border-dashed border-outline-300 bg-background-50 px-5 py-5">
                  <Text className="text-sm text-typography-500">
                    Нагрузок пока нет. Добавьте первую нагрузку, чтобы начать вести обязательные
                    платежи.
                  </Text>
                </Box>
              )}
            </VStack>
          </VStack>
        </ScrollView>
      </KeyboardAvoidingView>

      <BottomSheetModal
        ref={createSheetRef}
        snapPoints={createSheetSnapPoints}
        onDismiss={resetObligationForm}
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={{ backgroundColor: '#d1d5db' }}
        backgroundStyle={{ backgroundColor: '#ffffff' }}
      >
        <BottomSheetScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 24,
            paddingTop: 8,
            paddingBottom: 32,
          }}
        >
          <VStack space="lg">
            <Box className="flex-row items-center justify-between">
              <Heading size="lg" className="text-typography-900">
                {editingObligationRef.current ? 'Редактировать нагрузку' : 'Новая нагрузка'}
              </Heading>
              <Pressable
                onPress={() => createSheetRef.current?.dismiss()}
                className="h-10 w-10 items-center justify-center rounded-full bg-background-50"
              >
                <Feather name="x" size={18} color="#111827" />
              </Pressable>
            </Box>

            <FormInputField
              control={control}
              name="name"
              label="Название нагрузки"
              helperText="Например: Ипотека на квартиру."
              inputProps={{
                placeholder: 'Введите название',
                returnKeyType: 'done',
              }}
            />

            <VStack space="xs">
              <Text className="text-sm text-typography-500">Вид обязательного платежа</Text>
              <Pressable
                onPress={openTypeSheet}
                className="rounded-2xl border border-outline-200 bg-background-0 px-4 py-4"
              >
                <Box className="flex-row items-center justify-between">
                  <VStack space="xs">
                    <Text className="text-base text-typography-900">
                      {selectedObligationType?.name || 'Выбрать вид'}
                    </Text>
                    <Text className="text-xs text-typography-500">
                      {selectedObligationType ? 'Нажмите, чтобы изменить выбор.' : 'Выберите один из доступных типов.'}
                    </Text>
                  </VStack>
                  <Feather name="chevron-right" size={18} color="#6b7280" />
                </Box>
              </Pressable>
              {!!errors.obligationTypeId?.message && (
                <Text className="text-sm text-error-600">{errors.obligationTypeId.message}</Text>
              )}
            </VStack>

            <FormInputField
              control={control}
              name="comment"
              label="Комментарий"
              helperText="Необязательно. Можно кратко описать эту нагрузку."
              inputProps={{
                placeholder: 'Например: ежемесячный платеж по кредиту',
                multiline: true,
                numberOfLines: 4,
                textAlignVertical: 'top',
              }}
            />

            <Button
              size="lg"
              action="primary"
              onPress={() => {
                void handleCreateOrUpdateObligation();
              }}
              disabled={isSubmitting || !data?.obligationTypes.length}
            >
              <ButtonText>
                {isSubmitting
                  ? 'Сохраняем...'
                  : editingObligationRef.current
                    ? 'Сохранить изменения'
                    : 'Создать нагрузку'}
              </ButtonText>
            </Button>
            {editingObligationRef.current ? (
              <Button
                size="lg"
                action="negative"
                variant="outline"
                onPress={handleArchiveObligation}
                disabled={isSubmitting}
              >
                <ButtonText>Удалить обязательный платеж</ButtonText>
              </Button>
            ) : null}
          </VStack>
        </BottomSheetScrollView>
      </BottomSheetModal>

      <BottomSheetModal
        ref={typeSheetRef}
        snapPoints={typeSheetSnapPoints}
        stackBehavior="push"
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={{ backgroundColor: '#d1d5db' }}
        backgroundStyle={{ backgroundColor: '#ffffff' }}
      >
        <BottomSheetScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 24,
            paddingTop: 8,
            paddingBottom: 32,
            gap: 12,
          }}
        >
          <VStack space="md">
            <Box className="flex-row items-center justify-between">
              <Heading size="lg" className="text-typography-900">
                Выбрать вид нагрузки
              </Heading>
              <Pressable
                onPress={() => typeSheetRef.current?.dismiss()}
                className="h-10 w-10 items-center justify-center rounded-full bg-background-50"
              >
                <Feather name="x" size={18} color="#111827" />
              </Pressable>
            </Box>

            {data?.obligationTypes.map((type) => (
              <ObligationTypeOption
                key={type.id}
                type={type}
                isSelected={selectedObligationTypeId === type.id}
                onPress={() => handleSelectObligationType(type.id)}
              />
            ))}
          </VStack>
        </BottomSheetScrollView>
      </BottomSheetModal>
    </SafeAreaView>
  );
}
