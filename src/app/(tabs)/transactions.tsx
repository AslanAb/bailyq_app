import Feather from '@expo/vector-icons/Feather';
import { useFocusEffect } from 'expo-router';
import { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { AppDateTimePicker } from '@/src/components/app-date-time-picker';
import { useCallback, useEffect, useMemo, useState, type ComponentProps } from 'react';
import { Alert, Platform, Pressable, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { Input, InputField } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { WebDateInput } from '@/src/components/web-date-input';
import { KeyboardAwareScreen } from '@/src/components/keyboard-aware-screen';
import {
  getExpenseEntityBackgroundColor,
  getExpenseEntityColor,
  resolveExpenseCategoryIcon,
  resolveObligationTypeIcon,
} from '@/src/features/expenses/expenses-category-ui';
import { useExpenseSettingsQuery, useExpensesOverviewQuery } from '@/src/features/expenses/expenses.queries';
import { ExpenseCategory, Obligation } from '@/src/features/expenses/expenses.types';
import {
  parseAmountInput,
  sanitizeAmountInput,
} from '@/src/features/expenses/obligation-planning';
import {
  getIncomeCategoryBackgroundColor,
  getIncomeCategoryColor,
  resolveIncomeCategoryIcon,
} from '@/src/features/income/income-category-ui';
import { useIncomeSettingsQuery } from '@/src/features/income/income.queries';
import { IncomeCategory } from '@/src/features/income/income.types';
import { formatReportingPeriodStartLabel } from '@/src/features/reporting-period/reporting-period.repository';
import { useActiveReportingPeriodQuery } from '@/src/features/reporting-period/reporting-period.queries';
import {
  useCreateExpenseTransactionMutation,
  useCreateIncomeTransactionMutation,
} from '@/src/features/transactions/transactions.mutations';
import { ACTIVE_REPORTING_PERIOD_REQUIRED_MESSAGE } from '@/src/features/transactions/transactions.repository';
import { useTransactionsOverviewQuery } from '@/src/features/transactions/transactions.queries';
import { TransactionType } from '@/src/features/transactions/transactions.types';
import { useScreenRefresh } from '@/src/hooks/use-screen-refresh';
import {
  setExpensesInvalidateScope,
  setIncomeInvalidateScope,
} from '@/src/lib/mutation-invalidate-scope';
import { showErrorToast, showSuccessToast } from '@/src/lib/toast';
import { ZhanekoColors } from '@/src/theme/colors';

type ExpenseKind = 'category' | 'obligation';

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

function CategoryOption({
  color,
  iconName,
  isSelected,
  onPress,
  title,
}: {
  color: string;
  iconName: ComponentProps<typeof Feather>['name'];
  isSelected: boolean;
  onPress: () => void;
  title: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      className="rounded-2xl border px-4 py-4"
      style={{
        borderColor: isSelected ? ZhanekoColors.text : ZhanekoColors.inputBorder,
        backgroundColor: isSelected ? ZhanekoColors.segmentSelectedBg : 'transparent',
      }}
    >
      <Box className="flex-row items-center">
        <Box
          className="mr-3 h-11 w-11 items-center justify-center rounded-2xl"
          style={{ backgroundColor: `${color}20` }}
        >
          <Feather name={iconName} size={18} color={color} />
        </Box>
        <Text className="flex-1 text-base text-typography-900">{title}</Text>
        {isSelected ? <Feather name="check" size={18} color={ZhanekoColors.icon} /> : null}
      </Box>
    </Pressable>
  );
}

function ObligationOption({
  isSelected,
  obligation,
  onPress,
}: {
  isSelected: boolean;
  obligation: Obligation;
  onPress: () => void;
}) {
  const obligationType = obligation.obligationType;
  const iconName = resolveObligationTypeIcon(obligationType);
  const iconColor = getExpenseEntityColor(obligationType);
  const iconBackgroundColor = getExpenseEntityBackgroundColor(obligationType);

  return (
    <Pressable
      onPress={onPress}
      className="rounded-2xl border px-4 py-4"
      style={{
        borderColor: isSelected ? ZhanekoColors.text : ZhanekoColors.inputBorder,
        backgroundColor: isSelected ? ZhanekoColors.segmentSelectedBg : 'transparent',
      }}
    >
      <Box className="flex-row items-center">
        <Box
          className="mr-3 h-11 w-11 items-center justify-center rounded-2xl"
          style={{ backgroundColor: iconBackgroundColor }}
        >
          <Feather name={iconName} size={18} color={iconColor} />
        </Box>
        <VStack space="xs" className="flex-1">
          <Text className="text-base text-typography-900">{obligation.name}</Text>
          <Text className="text-sm text-typography-500">
            {obligationType?.name || 'Обязательный платёж'}
          </Text>
        </VStack>
        {isSelected ? <Feather name="check" size={18} color={ZhanekoColors.icon} /> : null}
      </Box>
    </Pressable>
  );
}

function CategoryOptionSkeleton() {
  return (
    <Box className="rounded-2xl border border-outline-200 bg-background-50 px-4 py-4">
      <Box className="flex-row items-center">
        <Box className="mr-3 h-11 w-11 rounded-2xl bg-background-100" />
        <Box className="h-5 flex-1 rounded-full bg-background-100" />
      </Box>
    </Box>
  );
}

function ObligationOptionSkeleton() {
  return (
    <Box className="rounded-2xl border border-outline-200 bg-background-50 px-4 py-4">
      <Box className="flex-row items-center">
        <Box className="mr-3 h-11 w-11 rounded-2xl bg-background-100" />
        <VStack space="xs" className="flex-1">
          <Box className="h-5 w-32 rounded-full bg-background-100" />
          <Box className="h-4 w-24 rounded-full bg-background-100" />
        </VStack>
      </Box>
    </Box>
  );
}

export default function TransactionsScreen() {
  const { data, error, isLoading, refetch } = useTransactionsOverviewQuery();
  const { data: activePeriod } = useActiveReportingPeriodQuery();
  const activePeriodId = activePeriod?.id ?? null;
  const hasActivePeriod = !!activePeriod || !!data?.hasActivePeriod;

  const [transactionType, setTransactionType] = useState<TransactionType>('expense');
  const [expenseKind, setExpenseKind] = useState<ExpenseKind>('category');
  const [amountDraft, setAmountDraft] = useState('');
  const [commentDraft, setCommentDraft] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedObligationId, setSelectedObligationId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [isAndroidDatePickerVisible, setIsAndroidDatePickerVisible] = useState(false);

  const needsIncomeCategories = transactionType === 'income';
  const needsExpenseCategories = transactionType === 'expense';
  const needsObligations = transactionType === 'expense' && expenseKind === 'obligation';

  const {
    data: incomeSettings,
    isLoading: isIncomeSettingsLoading,
    refetch: refetchIncomeSettings,
  } = useIncomeSettingsQuery({ enabled: needsIncomeCategories });
  const {
    data: expenseSettings,
    isLoading: isExpenseSettingsLoading,
    refetch: refetchExpenseSettings,
  } = useExpenseSettingsQuery({ enabled: needsExpenseCategories });
  const {
    data: expensesOverview,
    isLoading: isExpensesOverviewLoading,
    refetch: refetchExpensesOverview,
  } = useExpensesOverviewQuery(activePeriodId ?? undefined, { enabled: needsObligations });

  useEffect(() => {
    setExpensesInvalidateScope(activePeriodId);
    setIncomeInvalidateScope(activePeriodId);
  }, [activePeriodId]);

  useFocusEffect(
    useCallback(() => {
      if (transactionType === 'expense' && expenseKind === 'category') {
        void refetchExpenseSettings();
      }

      if (transactionType === 'income') {
        void refetchIncomeSettings();
      }
    }, [expenseKind, refetchExpenseSettings, refetchIncomeSettings, transactionType])
  );

  const createIncomeMutation = useCreateIncomeTransactionMutation();
  const createExpenseMutation = useCreateExpenseTransactionMutation();

  const { isRefreshing, onRefresh } = useScreenRefresh(async () => {
    await Promise.all([
      refetch(),
      refetchIncomeSettings(),
      refetchExpenseSettings(),
      refetchExpensesOverview(),
    ]);
  });

  const defaultIncomeCategoryId = useMemo(() => {
    const salaryCategory = incomeSettings?.categories.find((item) => item.slug === 'salary');
    return salaryCategory?.id ?? incomeSettings?.categories[0]?.id ?? null;
  }, [incomeSettings?.categories]);

  const defaultExpenseCategoryId = useMemo(
    () => expenseSettings?.categories[0]?.id ?? null,
    [expenseSettings?.categories]
  );

  const categories = transactionType === 'income'
    ? incomeSettings?.categories ?? []
    : expenseSettings?.categories ?? [];

  const obligations = expensesOverview?.obligations ?? [];
  const isCategoryOptionsLoading =
    transactionType === 'income'
      ? isIncomeSettingsLoading
      : expenseKind === 'category'
        ? isExpenseSettingsLoading
        : false;
  const isObligationOptionsLoading = isExpensesOverviewLoading;

  const resetForm = useCallback(
    (type: TransactionType = 'expense') => {
      setTransactionType(type);
      setExpenseKind('category');
      setAmountDraft('');
      setCommentDraft('');
      setSelectedCategoryId(
        type === 'income' ? defaultIncomeCategoryId : defaultExpenseCategoryId
      );
      setSelectedObligationId(null);
      setSelectedDate(new Date());
      setIsAndroidDatePickerVisible(false);
    },
    [defaultExpenseCategoryId, defaultIncomeCategoryId]
  );

  useEffect(() => {
    if (defaultExpenseCategoryId && !selectedCategoryId && transactionType === 'expense') {
      setSelectedCategoryId(defaultExpenseCategoryId);
    }
  }, [defaultExpenseCategoryId, selectedCategoryId, transactionType]);

  useEffect(() => {
    if (defaultIncomeCategoryId && !selectedCategoryId && transactionType === 'income') {
      setSelectedCategoryId(defaultIncomeCategoryId);
    }
  }, [defaultIncomeCategoryId, selectedCategoryId, transactionType]);

  useEffect(() => {
    if (error && !isNoDataError(error)) {
      Alert.alert('Ошибка', error.message);
    }
  }, [error]);

  useEffect(() => {
    if (createIncomeMutation.error) {
      showErrorToast({ text1: 'Ошибка', text2: createIncomeMutation.error.message });
    }
  }, [createIncomeMutation.error]);

  useEffect(() => {
    if (createExpenseMutation.error) {
      showErrorToast({ text1: 'Ошибка', text2: createExpenseMutation.error.message });
    }
  }, [createExpenseMutation.error]);

  const handleDateChange = useCallback((event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') {
      setIsAndroidDatePickerVisible(false);
    }

    if (event.type === 'dismissed' || !date) {
      return;
    }

    setSelectedDate(date);
  }, []);

  const openAndroidDatePicker = useCallback(() => {
    setIsAndroidDatePickerVisible(true);
  }, []);

  const handleSaveTransaction = useCallback(async () => {
    const amount = parseAmountInput(amountDraft);

    if (amount === null || amount <= 0) {
      showErrorToast({ text1: 'Ошибка', text2: 'Введите сумму операции.' });
      return;
    }

    if (!hasActivePeriod) {
      showErrorToast({
        text1: 'ОП не начат',
        text2: ACTIVE_REPORTING_PERIOD_REQUIRED_MESSAGE,
      });
      return;
    }

    if (transactionType === 'income') {
      if (!selectedCategoryId) {
        showErrorToast({ text1: 'Ошибка', text2: 'Выберите категорию.' });
        return;
      }

      await createIncomeMutation.mutateAsync({
        amount,
        categoryId: selectedCategoryId,
        comment: commentDraft.trim() || null,
        transactionDate: toIsoDate(selectedDate),
      });
    } else if (expenseKind === 'obligation') {
      if (!selectedObligationId) {
        showErrorToast({ text1: 'Ошибка', text2: 'Выберите обязательный платёж.' });
        return;
      }

      await createExpenseMutation.mutateAsync({
        amount,
        obligationId: selectedObligationId,
        comment: commentDraft.trim() || null,
        transactionDate: toIsoDate(selectedDate),
      });
    } else {
      if (!selectedCategoryId) {
        showErrorToast({ text1: 'Ошибка', text2: 'Выберите категорию.' });
        return;
      }

      await createExpenseMutation.mutateAsync({
        amount,
        categoryId: selectedCategoryId,
        comment: commentDraft.trim() || null,
        transactionDate: toIsoDate(selectedDate),
      });
    }

    resetForm(transactionType);
    showSuccessToast({
      text1: 'Готово',
      text2:
        transactionType === 'income'
          ? 'Доход сохранён.'
          : expenseKind === 'obligation'
            ? 'Оплата обязательного платежа сохранена.'
            : 'Расход сохранён.',
    });
  }, [
    hasActivePeriod,
    amountDraft,
    commentDraft,
    createExpenseMutation,
    createIncomeMutation,
    expenseKind,
    resetForm,
    selectedCategoryId,
    selectedDate,
    selectedObligationId,
    transactionType,
  ]);

  const isSubmitting = createIncomeMutation.isPending || createExpenseMutation.isPending;

  return (
    <SafeAreaView className="flex-1 bg-background-0">
      <KeyboardAwareScreen
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 24,
          paddingTop: 24,
          paddingBottom: 32,
        }}
        refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => {
                void onRefresh();
              }}
              tintColor={ZhanekoColors.icon}
              colors={[ZhanekoColors.icon]}
              progressViewOffset={12}
            />
          }
          showsVerticalScrollIndicator={false}
        >
          <VStack space="lg">
            <VStack space="xs">
              <Heading size="2xl" className="text-typography-900">
                Новая операция
              </Heading>
              {!isLoading && !hasActivePeriod ? (
                <Text className="text-sm text-warning-700">
                  ОП не начат — новые операции недоступны. Начните отчётный период на главной.
                </Text>
              ) : null}
              {!isLoading && hasActivePeriod && data?.activePeriodStartDate ? (
                <Text className="text-sm text-typography-500">
                  Текущий период с {formatReportingPeriodStartLabel(data.activePeriodStartDate)}
                </Text>
              ) : null}
            </VStack>

            <Box className="rounded-3xl border border-outline-200 bg-background-50 px-5 py-5">
              <VStack space="lg">
                <Box className="flex-row rounded-2xl bg-background-100 p-1">
                  <Pressable
                    onPress={() => resetForm('income')}
                    className="flex-1 rounded-xl px-3 py-3"
                    style={{
                      backgroundColor:
                        transactionType === 'income'
                          ? ZhanekoColors.segmentSelectedBg
                          : 'transparent',
                    }}
                  >
                    <Text
                      className="text-center text-sm font-medium"
                      style={{
                        color:
                          transactionType === 'income'
                            ? ZhanekoColors.text
                            : ZhanekoColors.textMuted,
                      }}
                    >
                      Доход
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => resetForm('expense')}
                    className="flex-1 rounded-xl px-3 py-3"
                    style={{
                      backgroundColor:
                        transactionType === 'expense'
                          ? ZhanekoColors.segmentSelectedBg
                          : 'transparent',
                    }}
                  >
                    <Text
                      className="text-center text-sm font-medium"
                      style={{
                        color:
                          transactionType === 'expense'
                            ? ZhanekoColors.text
                            : ZhanekoColors.textMuted,
                      }}
                    >
                      Расход
                    </Text>
                  </Pressable>
                </Box>

                {transactionType === 'expense' ? (
                  <Box className="flex-row rounded-2xl bg-background-100 p-1">
                    <Pressable
                      onPress={() => {
                        setExpenseKind('category');
                        setSelectedObligationId(null);
                        setSelectedCategoryId(defaultExpenseCategoryId);
                      }}
                      className="flex-1 rounded-xl px-3 py-3"
                      style={{
                        backgroundColor:
                          expenseKind === 'category'
                            ? ZhanekoColors.segmentSelectedBg
                            : 'transparent',
                      }}
                    >
                      <Text
                        className="text-center text-sm font-medium"
                        style={{
                          color:
                            expenseKind === 'category'
                              ? ZhanekoColors.text
                              : ZhanekoColors.textMuted,
                        }}
                      >
                        Категория
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setExpenseKind('obligation');
                        setSelectedCategoryId(null);
                        setSelectedObligationId(obligations[0]?.id ?? null);
                      }}
                      className="flex-1 rounded-xl px-3 py-3"
                      style={{
                        backgroundColor:
                          expenseKind === 'obligation'
                            ? ZhanekoColors.segmentSelectedBg
                            : 'transparent',
                      }}
                    >
                      <Text
                        className="text-center text-sm font-medium"
                        style={{
                          color:
                            expenseKind === 'obligation'
                              ? ZhanekoColors.text
                              : ZhanekoColors.textMuted,
                        }}
                      >
                        Обязательный
                      </Text>
                    </Pressable>
                  </Box>
                ) : null}

                <VStack space="xs">
                  <Text className="text-sm text-typography-500">Сумма</Text>
                  <Input>
                    <InputField
                      value={amountDraft}
                      onChangeText={(value) => setAmountDraft(sanitizeAmountInput(value))}
                      keyboardType="numeric"
                      placeholder="0"
                    />
                  </Input>
                </VStack>

                <VStack space="xs">
                  <Text className="text-sm text-typography-500">Комментарий</Text>
                  <Input>
                    <InputField
                      value={commentDraft}
                      onChangeText={setCommentDraft}
                      placeholder="Необязательно"
                    />
                  </Input>
                </VStack>

                <VStack space="xs">
                  <Text className="text-sm text-typography-500">Дата</Text>
                  {Platform.OS === 'ios' ? (
                    <Box className="rounded-2xl border border-outline-200 bg-background-50 px-2 py-2">
                      <AppDateTimePicker
                        value={selectedDate}
                        mode="date"
                        display="spinner"
                        maximumDate={new Date()}
                        onChange={handleDateChange}
                        locale="ru-RU"
                      />
                    </Box>
                  ) : Platform.OS === 'web' ? (
                    <WebDateInput
                      value={selectedDate}
                      maximumDate={new Date()}
                      onChange={setSelectedDate}
                    />
                  ) : (
                    <>
                      <Pressable
                        onPress={openAndroidDatePicker}
                        className="rounded-2xl border border-outline-200 bg-background-0 px-4 py-4"
                      >
                        <Box className="flex-row items-center justify-between">
                          <Text className="text-base text-typography-900">
                            {formatReportingPeriodStartLabel(toIsoDate(selectedDate))}
                          </Text>
                          <Feather name="calendar" size={18} color={ZhanekoColors.icon} />
                        </Box>
                      </Pressable>

                      {isAndroidDatePickerVisible ? (
                        <AppDateTimePicker
                          value={selectedDate}
                          mode="date"
                          display="default"
                          maximumDate={new Date()}
                          onChange={handleDateChange}
                        />
                      ) : null}
                    </>
                  )}
                </VStack>

                {transactionType === 'income' || expenseKind === 'category' ? (
                  <VStack space="sm">
                    <Text className="text-sm text-typography-500">Категория</Text>
                    {isCategoryOptionsLoading ? (
                      <>
                        <CategoryOptionSkeleton />
                        <CategoryOptionSkeleton />
                      </>
                    ) : categories.length ? (
                      categories.map((category) => {
                        const isIncomeCategory = transactionType === 'income';
                        const incomeCategory = category as IncomeCategory;
                        const expenseCategory = category as ExpenseCategory;
                        const iconName = isIncomeCategory
                          ? resolveIncomeCategoryIcon(incomeCategory)
                          : resolveExpenseCategoryIcon(expenseCategory);
                        const iconColor = isIncomeCategory
                          ? getIncomeCategoryColor(incomeCategory)
                          : getExpenseEntityColor(expenseCategory);

                        return (
                          <CategoryOption
                            key={category.id}
                            title={category.title}
                            iconName={iconName}
                            color={iconColor}
                            isSelected={selectedCategoryId === category.id}
                            onPress={() => setSelectedCategoryId(category.id)}
                          />
                        );
                      })
                    ) : (
                      <Text className="text-sm text-typography-500">
                        {transactionType === 'income'
                          ? 'Добавьте виды дохода в настройках.'
                          : 'Добавьте категории расходов в настройках.'}
                      </Text>
                    )}
                  </VStack>
                ) : (
                  <VStack space="sm">
                    <Text className="text-sm text-typography-500">Обязательный платёж</Text>
                    {isObligationOptionsLoading ? (
                      <>
                        <ObligationOptionSkeleton />
                        <ObligationOptionSkeleton />
                      </>
                    ) : obligations.length ? (
                      obligations.map((obligation) => (
                        <ObligationOption
                          key={obligation.id}
                          obligation={obligation}
                          isSelected={selectedObligationId === obligation.id}
                          onPress={() => {
                            setSelectedObligationId(obligation.id);
                            if (obligation.currentPeriodAmount) {
                              setAmountDraft(String(Math.round(obligation.currentPeriodAmount)));
                            }
                          }}
                        />
                      ))
                    ) : (
                      <Text className="text-sm text-typography-500">
                        Добавьте обязательные платежи на экране «Расходы».
                      </Text>
                    )}
                  </VStack>
                )}

                <Button
                  size="lg"
                  action="primary"
                  onPress={() => {
                    void handleSaveTransaction();
                  }}
                  disabled={
                    isSubmitting ||
                    !hasActivePeriod ||
                    (transactionType === 'income' &&
                      (isCategoryOptionsLoading || !categories.length)) ||
                    (transactionType === 'expense' &&
                      expenseKind === 'category' &&
                      (isCategoryOptionsLoading || !categories.length)) ||
                    (transactionType === 'expense' &&
                      expenseKind === 'obligation' &&
                      (isObligationOptionsLoading || !obligations.length))
                  }
                >
                  <ButtonText>
                    {isSubmitting ? 'Сохраняем...' : 'Сохранить'}
                  </ButtonText>
                </Button>
              </VStack>
            </Box>

          </VStack>
      </KeyboardAwareScreen>
    </SafeAreaView>
  );
}
