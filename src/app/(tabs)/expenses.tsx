import Feather from '@expo/vector-icons/Feather';
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { yupResolver } from '@hookform/resolvers/yup';
import { router } from 'expo-router';
import { useEffect, useCallback, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as yup from 'yup';

import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { Input, InputField } from '@/components/ui/input';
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
  useSaveObligationPeriodPlansMutation,
  useUpdateObligationMutation,
} from '@/src/features/expenses/expenses.mutations';
import {
  createEmptyPeriodAmountDrafts,
  formatAmountInputValue,
  parseAmountInput,
  sanitizeAmountInput,
} from '@/src/features/expenses/obligation-planning';
import {
  useExpensesOverviewQuery,
  useObligationPeriodPlansQuery,
} from '@/src/features/expenses/expenses.queries';
import { formatReportingPeriodStartLabel } from '@/src/features/reporting-period/reporting-period.repository';
import { useActiveReportingPeriodQuery } from '@/src/features/reporting-period/reporting-period.queries';
import { useCreateExpenseTransactionMutation } from '@/src/features/transactions/transactions.mutations';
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

const OBLIGATIONS_PREVIEW_COUNT = 3;
const EXPENSES_PAGE_SIZE = 5;

function isNoDataError(error: Error) {
  const message = error.message.toLowerCase();

  return (
    message.includes('0 rows') ||
    message.includes('no rows') ||
    message.includes('json object requested') ||
    message.includes('multiple (or no) rows returned')
  );
}

function toIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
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
  const { data: activePeriod } = useActiveReportingPeriodQuery();
  const createExpenseTransactionMutation = useCreateExpenseTransactionMutation();
  const archiveObligationMutation = useArchiveObligationMutation();
  const createObligationMutation = useCreateObligationMutation();
  const updateObligationMutation = useUpdateObligationMutation();
  const saveObligationPeriodPlansMutation = useSaveObligationPeriodPlansMutation();
  const obligationSheetRef = useRef<BottomSheetModal>(null);
  const amountsSheetRef = useRef<BottomSheetModal>(null);
  const paySheetRef = useRef<BottomSheetModal>(null);
  const typeSheetRef = useRef<BottomSheetModal>(null);
  const obligationSheetSnapPoints = useMemo(() => ['78%'], []);
  const amountsSheetSnapPoints = useMemo(() => ['92%'], []);
  const paySheetSnapPoints = useMemo(() => ['72%'], []);
  const typeSheetSnapPoints = useMemo(() => ['65%'], []);
  const editingObligationRef = useRef<Obligation | null>(null);
  const planningObligationRef = useRef<Obligation | null>(null);
  const payingObligationRef = useRef<Obligation | null>(null);
  const [planningObligationId, setPlanningObligationId] = useState<string | null>(null);
  const [periodAmountDrafts, setPeriodAmountDrafts] = useState<Record<string, string>>({});
  const [paymentAmountDraft, setPaymentAmountDraft] = useState('');
  const [paymentCommentDraft, setPaymentCommentDraft] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date());
  const [isPaymentDatePickerVisible, setIsPaymentDatePickerVisible] = useState(false);
  const [showAllObligations, setShowAllObligations] = useState(false);
  const [currentExpensesPage, setCurrentExpensesPage] = useState(0);
  const { data: periodPlans, isLoading: isPeriodPlansLoading } =
    useObligationPeriodPlansQuery(planningObligationId);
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
  const obligations = data?.obligations ?? [];
  const expenses = data?.expenses ?? [];
  const hasHiddenObligations = obligations.length > OBLIGATIONS_PREVIEW_COUNT;
  const expensesTotalPages = Math.max(1, Math.ceil(expenses.length / EXPENSES_PAGE_SIZE));
  const safeExpensesPage = Math.min(currentExpensesPage, expensesTotalPages - 1);
  const visibleObligations =
    showAllObligations || !hasHiddenObligations
      ? obligations
      : obligations.slice(0, OBLIGATIONS_PREVIEW_COUNT);
  const visibleExpenses = expenses.slice(
    safeExpensesPage * EXPENSES_PAGE_SIZE,
    safeExpensesPage * EXPENSES_PAGE_SIZE + EXPENSES_PAGE_SIZE
  );
  const showExpensesPagination = expenses.length > EXPENSES_PAGE_SIZE;

  useEffect(() => {
    if (currentExpensesPage > expensesTotalPages - 1) {
      setCurrentExpensesPage(expensesTotalPages - 1);
    }
  }, [currentExpensesPage, expensesTotalPages]);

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

  useEffect(() => {
    if (createExpenseTransactionMutation.error) {
      showErrorToast({
        text1: 'Ошибка',
        text2: createExpenseTransactionMutation.error.message,
      });
    }
  }, [createExpenseTransactionMutation.error]);

  useEffect(() => {
    if (saveObligationPeriodPlansMutation.error) {
      showErrorToast({
        text1: 'Ошибка',
        text2: saveObligationPeriodPlansMutation.error.message,
      });
    }
  }, [saveObligationPeriodPlansMutation.error]);

  useEffect(() => {
    if (!planningObligationId || !periodPlans) {
      return;
    }

    setPeriodAmountDrafts(
      Object.fromEntries(
        periodPlans.map((period) => [period.periodId, formatAmountInputValue(period.amount)])
      )
    );
  }, [planningObligationId, periodPlans]);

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

  const resetObligationForm = useCallback(
    (obligation: Obligation | null = null) => {
      editingObligationRef.current = obligation;
      reset({
        comment: obligation?.comment ?? '',
        name: obligation?.name ?? '',
        obligationTypeId: obligation?.obligationTypeId ?? data?.obligationTypes[0]?.id ?? '',
      });
    },
    [data?.obligationTypes, reset]
  );

  const resetAmountsForm = useCallback((obligation: Obligation | null = null) => {
    planningObligationRef.current = obligation;
    setPlanningObligationId(obligation?.id ?? null);
    setPeriodAmountDrafts({});
  }, []);

  const buildPeriodPlanEntries = useCallback(() => {
    return (periodPlans ?? []).map((period) => ({
      amount: parseAmountInput(periodAmountDrafts[period.periodId] ?? ''),
      periodId: period.periodId,
    }));
  }, [periodAmountDrafts, periodPlans]);

  const openCreateObligationSheet = useCallback(() => {
    resetObligationForm();
    obligationSheetRef.current?.present();
  }, [resetObligationForm]);

  const openEditObligationSheet = useCallback(
    (obligation: Obligation) => {
      resetObligationForm(obligation);
      obligationSheetRef.current?.present();
    },
    [resetObligationForm]
  );

  const openAmountsSheet = useCallback(
    (obligation: Obligation) => {
      resetAmountsForm(obligation);
      amountsSheetRef.current?.present();
    },
    [resetAmountsForm]
  );

  const openPaySheet = useCallback((obligation: Obligation) => {
    payingObligationRef.current = obligation;
    setPaymentAmountDraft(formatAmountInputValue(obligation.currentPeriodAmount));
    setPaymentCommentDraft('');
    setPaymentDate(new Date());
    setIsPaymentDatePickerVisible(false);
    paySheetRef.current?.present();
  }, []);

  const handlePaymentDateChange = useCallback((event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') {
      setIsPaymentDatePickerVisible(false);
    }

    if (event.type === 'dismissed' || !date) {
      return;
    }

    setPaymentDate(date);
  }, []);

  const handlePayObligation = useCallback(async () => {
    const obligation = payingObligationRef.current;

    if (!obligation) {
      return;
    }

    if (!activePeriod) {
      showErrorToast({
        text1: 'Ошибка',
        text2: 'Для оплаты обязательного платежа нужен активный отчётный период.',
      });
      return;
    }

    const amount = parseAmountInput(paymentAmountDraft);

    if (amount === null || amount <= 0) {
      showErrorToast({ text1: 'Ошибка', text2: 'Введите сумму оплаты.' });
      return;
    }

    await createExpenseTransactionMutation.mutateAsync({
      amount,
      obligationId: obligation.id,
      comment: paymentCommentDraft.trim() || null,
      transactionDate: toIsoDate(paymentDate),
    });

    paySheetRef.current?.dismiss();
    showSuccessToast({
      text1: 'Готово',
      text2: 'Оплата обязательного платежа сохранена.',
    });
  }, [
    activePeriod,
    createExpenseTransactionMutation,
    paymentAmountDraft,
    paymentCommentDraft,
    paymentDate,
  ]);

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

      obligationSheetRef.current?.dismiss();
      showSuccessToast({
        text1: 'Готово',
        text2: editingObligationRef.current
          ? 'Нагрузка обновлена.'
          : 'Новая нагрузка добавлена.',
      });
    },
    () => {}
  );

  const handleSavePeriodPlans = useCallback(async () => {
    if (!planningObligationRef.current) {
      return;
    }

    await saveObligationPeriodPlansMutation.mutateAsync({
      obligationId: planningObligationRef.current.id,
      entries: buildPeriodPlanEntries(),
    });

    amountsSheetRef.current?.dismiss();
    showSuccessToast({
      text1: 'Готово',
      text2: 'Плановые суммы сохранены.',
    });
  }, [buildPeriodPlanEntries, saveObligationPeriodPlansMutation]);

  const isObligationSubmitting =
    createObligationMutation.isPending ||
    updateObligationMutation.isPending ||
    archiveObligationMutation.isPending;

  const isAmountsSubmitting = saveObligationPeriodPlansMutation.isPending;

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
            obligationSheetRef.current?.dismiss();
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
                    : activePeriod
                      ? `Расходные операции текущего ОП «${activePeriod.title}». Новый расход — на странице «Транзакции».`
                      : 'Начните отчётный период — здесь появятся расходы текущего ОП.'}
              </Text>
              {activePeriod ? (
                <Text className="text-sm text-typography-500">
                  С {formatReportingPeriodStartLabel(activePeriod.startDate)}
                </Text>
              ) : null}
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

              {obligations.length ? (
                <>
                  {visibleObligations.map((item) => {
                    const obligationType = item.obligationType;
                    const iconName = resolveObligationTypeIcon(obligationType);
                    const iconColor = getExpenseEntityColor(obligationType);
                    const iconBackgroundColor = getExpenseEntityBackgroundColor(obligationType);

                    return (
                      <Box
                        key={item.id}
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
                            {item.currentPeriodAmount !== null ? (
                              <Text className="text-sm font-medium text-typography-900">
                                В текущем периоде: {formatCurrency(item.currentPeriodAmount)}
                              </Text>
                            ) : (
                              <Text className="text-sm text-typography-500">
                                Сумма на текущий период не задана
                              </Text>
                            )}
                            {item.comment ? (
                              <Text className="text-sm text-typography-500">{item.comment}</Text>
                            ) : null}
                          </VStack>
                          <Box className="ml-2 flex-row items-center">
                            <Pressable
                              onPress={() => openPaySheet(item)}
                              className="mr-2 h-10 w-10 items-center justify-center rounded-full bg-primary-500"
                              accessibilityLabel="Оплатить обязательный платёж"
                            >
                              <Feather name="credit-card" size={18} color="#ffffff" />
                            </Pressable>
                            <Pressable
                              onPress={() => openAmountsSheet(item)}
                              className="mr-2 h-10 w-10 items-center justify-center rounded-full bg-background-100"
                              accessibilityLabel="Добавить суммы по месяцам"
                            >
                              <Feather name="calendar" size={18} color="#2563eb" />
                            </Pressable>
                            <Pressable
                              onPress={() => openEditObligationSheet(item)}
                              className="h-10 w-10 items-center justify-center rounded-full bg-background-100"
                              accessibilityLabel="Редактировать нагрузку"
                            >
                              <Feather name="edit-2" size={18} color="#111827" />
                            </Pressable>
                          </Box>
                        </Box>
                      </Box>
                    );
                  })}

                  {hasHiddenObligations && !showAllObligations ? (
                    <Button
                      size="md"
                      variant="outline"
                      action="secondary"
                      onPress={() => setShowAllObligations(true)}
                    >
                      <ButtonText>
                        Ещё {obligations.length - OBLIGATIONS_PREVIEW_COUNT}
                      </ButtonText>
                    </Button>
                  ) : null}

                  {hasHiddenObligations && showAllObligations ? (
                    <Button
                      size="md"
                      variant="outline"
                      action="secondary"
                      onPress={() => setShowAllObligations(false)}
                    >
                      <ButtonText>Скрыть</ButtonText>
                    </Button>
                  ) : null}
                </>
              ) : (
                <Box className="rounded-2xl border border-dashed border-outline-300 bg-background-50 px-5 py-5">
                  <Text className="text-sm text-typography-500">
                    Нагрузок пока нет. Добавьте первую нагрузку, чтобы начать вести обязательные
                    платежи.
                  </Text>
                </Box>
              )}
            </VStack>

            <VStack space="md">
              <Heading size="lg" className="text-typography-900">
                Расходные операции
              </Heading>

              {expenses.length ? (
                <>
                  {visibleExpenses.map((item) => (
                    <Box
                      key={item.id}
                      className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-4"
                    >
                      <VStack space="xs">
                        <Text className="flex-1 text-base text-typography-900">{item.title}</Text>
                        <Heading size="lg" className="text-typography-900">
                          {formatCurrency(item.amount)}
                        </Heading>
                        {item.obligationName ? (
                          <Text className="text-sm text-typography-500">
                            Обязательный платёж: {item.obligationName}
                          </Text>
                        ) : null}
                        <Text className="text-sm text-typography-500">
                          Дата: {formatExpenseDate(item.receivedDate)}
                        </Text>
                      </VStack>
                    </Box>
                  ))}

                  {showExpensesPagination ? (
                    <Box className="flex-row items-center justify-between gap-3">
                      <Button
                        size="md"
                        variant="outline"
                        action="secondary"
                        className="flex-1"
                        onPress={() => setCurrentExpensesPage((page) => Math.max(0, page - 1))}
                        disabled={safeExpensesPage === 0}
                      >
                        <ButtonText>Назад</ButtonText>
                      </Button>

                      <Text className="text-sm text-typography-500">
                        {safeExpensesPage + 1} / {expensesTotalPages}
                      </Text>

                      <Button
                        size="md"
                        variant="outline"
                        action="secondary"
                        className="flex-1"
                        onPress={() =>
                          setCurrentExpensesPage((page) =>
                            Math.min(expensesTotalPages - 1, page + 1)
                          )
                        }
                        disabled={safeExpensesPage >= expensesTotalPages - 1}
                      >
                        <ButtonText>Вперёд</ButtonText>
                      </Button>
                    </Box>
                  ) : null}
                </>
              ) : (
                <Box className="rounded-2xl border border-dashed border-outline-300 bg-background-50 px-5 py-5">
                  <Text className="text-sm text-typography-500">
                    {activePeriod
                      ? 'Расходных операций в текущем отчётном периоде пока нет. Добавьте расход на странице «Транзакции».'
                      : 'Отчётный период не начат. После его старта здесь будут расходы только текущего ОП.'}
                  </Text>
                </Box>
              )}
            </VStack>
          </VStack>
        </ScrollView>
      </KeyboardAvoidingView>

      <BottomSheetModal
        ref={obligationSheetRef}
        snapPoints={obligationSheetSnapPoints}
        onDismiss={() => resetObligationForm()}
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
                onPress={() => obligationSheetRef.current?.dismiss()}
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
                      {selectedObligationType
                        ? 'Нажмите, чтобы изменить выбор.'
                        : 'Выберите один из доступных типов.'}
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
              disabled={isObligationSubmitting || !data?.obligationTypes.length}
            >
              <ButtonText>
                {isObligationSubmitting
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
                disabled={isObligationSubmitting}
              >
                <ButtonText>Удалить обязательный платеж</ButtonText>
              </Button>
            ) : null}
          </VStack>
        </BottomSheetScrollView>
      </BottomSheetModal>

      <BottomSheetModal
        ref={amountsSheetRef}
        snapPoints={amountsSheetSnapPoints}
        onDismiss={() => resetAmountsForm()}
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
                Суммы по периодам
              </Heading>
              <Pressable
                onPress={() => amountsSheetRef.current?.dismiss()}
                className="h-10 w-10 items-center justify-center rounded-full bg-background-50"
              >
                <Feather name="x" size={18} color="#111827" />
              </Pressable>
            </Box>

            {planningObligationRef.current ? (
              <Box className="rounded-2xl border border-outline-200 bg-background-50 px-4 py-4">
                <Text className="text-base font-medium text-typography-900">
                  {planningObligationRef.current.name}
                </Text>
                <Text className="text-sm text-typography-500">
                  {planningObligationRef.current.obligationType?.name || 'Тип не указан'}
                </Text>
              </Box>
            ) : null}

            <VStack space="xs">
              <Text className="text-sm text-typography-500">Плановые суммы</Text>
              <Text className="text-xs text-typography-500">
                Суммы привязаны к отчётным периодам. Чтобы начать новый период, откройте главную
                страницу и укажите дату получения зарплаты.
              </Text>
            </VStack>

            {isPeriodPlansLoading && planningObligationId ? (
              <Text className="text-sm text-typography-500">Загружаем план по периодам...</Text>
            ) : periodPlans?.length ? (
              periodPlans.map((period) => (
                <Box
                  key={period.periodId}
                  className="rounded-2xl border border-outline-200 bg-background-0 px-4 py-4"
                >
                  <VStack space="xs">
                    <Box className="flex-row items-center justify-between">
                      <Text className="text-base text-typography-900">{period.title}</Text>
                      <Text className="text-xs text-typography-500">
                        {period.isCurrent ? 'Текущий период' : 'Закрытый период'}
                      </Text>
                    </Box>
                    <Text className="text-xs text-typography-500">
                      С {formatReportingPeriodStartLabel(period.startDate)}
                      {period.endDate
                        ? ` по ${formatReportingPeriodStartLabel(period.endDate)}`
                        : ''}
                    </Text>
                    <Input size="lg" variant="outline">
                      <InputField
                        value={periodAmountDrafts[period.periodId] ?? ''}
                        onChangeText={(value) => {
                          setPeriodAmountDrafts((current) => ({
                            ...current,
                            [period.periodId]: sanitizeAmountInput(value),
                          }));
                        }}
                        placeholder="0"
                        keyboardType="numeric"
                        returnKeyType="done"
                      />
                    </Input>
                  </VStack>
                </Box>
              ))
            ) : (
              <Box className="rounded-2xl border border-dashed border-outline-300 bg-background-50 px-4 py-4">
                <Text className="text-sm text-typography-500">
                  Отчётный период ещё не начат. Сначала начните его на главной странице.
                </Text>
              </Box>
            )}

            <Button
              size="lg"
              action="primary"
              onPress={() => {
                void handleSavePeriodPlans();
              }}
              disabled={isAmountsSubmitting || !planningObligationRef.current || !periodPlans?.length}
            >
              <ButtonText>{isAmountsSubmitting ? 'Сохраняем...' : 'Сохранить суммы'}</ButtonText>
            </Button>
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

      <BottomSheetModal
        ref={paySheetRef}
        snapPoints={paySheetSnapPoints}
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
                Оплата нагрузки
              </Heading>
              <Pressable
                onPress={() => paySheetRef.current?.dismiss()}
                className="h-10 w-10 items-center justify-center rounded-full bg-background-50"
              >
                <Feather name="x" size={18} color="#111827" />
              </Pressable>
            </Box>

            {payingObligationRef.current ? (
              <Box className="rounded-2xl border border-outline-200 bg-background-50 px-4 py-4">
                <Text className="text-base text-typography-900">
                  {payingObligationRef.current.name}
                </Text>
                <Text className="text-sm text-typography-500">
                  {payingObligationRef.current.obligationType?.name || 'Обязательный платёж'}
                </Text>
              </Box>
            ) : null}

            <Text className="text-sm text-typography-500">
              {activePeriod
                ? `Оплата попадёт в отчётный период «${activePeriod.title}».`
                : 'Сначала начните отчётный период на главной странице.'}
            </Text>

            <VStack space="xs">
              <Text className="text-sm text-typography-500">Сумма оплаты</Text>
              <Input>
                <InputField
                  value={paymentAmountDraft}
                  onChangeText={(value) => setPaymentAmountDraft(sanitizeAmountInput(value))}
                  keyboardType="numeric"
                  placeholder="0"
                />
              </Input>
            </VStack>

            <VStack space="xs">
              <Text className="text-sm text-typography-500">Комментарий</Text>
              <Input>
                <InputField
                  value={paymentCommentDraft}
                  onChangeText={setPaymentCommentDraft}
                  placeholder="Необязательно"
                />
              </Input>
            </VStack>

            <VStack space="xs">
              <Text className="text-sm text-typography-500">Дата оплаты</Text>
              {Platform.OS === 'ios' ? (
                <Box className="rounded-2xl border border-outline-200 bg-background-0 px-2 py-2">
                  <DateTimePicker
                    value={paymentDate}
                    mode="date"
                    display="spinner"
                    maximumDate={new Date()}
                    onChange={handlePaymentDateChange}
                    locale="ru-RU"
                  />
                </Box>
              ) : (
                <>
                  <Pressable
                    onPress={() => setIsPaymentDatePickerVisible(true)}
                    className="rounded-2xl border border-outline-200 bg-background-0 px-4 py-4"
                  >
                    <Box className="flex-row items-center justify-between">
                      <Text className="text-base text-typography-900">
                        {formatReportingPeriodStartLabel(toIsoDate(paymentDate))}
                      </Text>
                      <Feather name="calendar" size={18} color="#2563eb" />
                    </Box>
                  </Pressable>

                  {isPaymentDatePickerVisible ? (
                    <DateTimePicker
                      value={paymentDate}
                      mode="date"
                      display="default"
                      maximumDate={new Date()}
                      onChange={handlePaymentDateChange}
                    />
                  ) : null}
                </>
              )}
            </VStack>

            <Button
              size="lg"
              action="primary"
              onPress={() => {
                void handlePayObligation();
              }}
              disabled={createExpenseTransactionMutation.isPending || !activePeriod}
            >
              <ButtonText>
                {createExpenseTransactionMutation.isPending ? 'Сохраняем...' : 'Сохранить оплату'}
              </ButtonText>
            </Button>
          </VStack>
        </BottomSheetScrollView>
      </BottomSheetModal>
    </SafeAreaView>
  );
}
