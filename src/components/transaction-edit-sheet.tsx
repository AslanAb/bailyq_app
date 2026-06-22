import Feather from '@expo/vector-icons/Feather';
import {
  BottomSheetBackdrop,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { AppDateTimePicker } from '@/src/components/app-date-time-picker';
import { forwardRef, useCallback, useImperativeHandle, useMemo, useRef, useState, type ComponentProps } from 'react';
import { Alert, Platform, Pressable } from 'react-native';

import { AppBottomSheetModal, type AppBottomSheetModalRef } from '@/src/components/app-bottom-sheet-modal';
import { ConfirmDialog } from '@/src/components/confirm-dialog';
import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { Input, InputField } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { WebDateInput } from '@/src/components/web-date-input';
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
  getIncomeCategoryColor,
  resolveIncomeCategoryIcon,
} from '@/src/features/income/income-category-ui';
import { useIncomeSettingsQuery } from '@/src/features/income/income.queries';
import { IncomeCategory } from '@/src/features/income/income.types';
import { formatReportingPeriodStartLabel } from '@/src/features/reporting-period/reporting-period.repository';
import {
  useDeleteTransactionMutation,
  useUpdateExpenseTransactionMutation,
  useUpdateIncomeTransactionMutation,
} from '@/src/features/transactions/transactions.mutations';
import { TransactionType } from '@/src/features/transactions/transactions.types';
import {
  setExpensesInvalidateScope,
  setIncomeInvalidateScope,
} from '@/src/lib/mutation-invalidate-scope';
import { showErrorToast, showSuccessToast } from '@/src/lib/toast';
import { ZhanekoColors } from '@/src/theme/colors';

export type EditableTransaction = {
  amount: number;
  categoryId: string | null;
  comment: string | null;
  id: string;
  obligationId: string | null;
  receivedDate: string | null;
  type: TransactionType;
};

export type TransactionEditSheetRef = {
  open: (transaction: EditableTransaction) => void;
};

type ExpenseKind = 'category' | 'obligation';

function toIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

function parseDateValue(value: string | null) {
  if (!value) {
    return new Date();
  }

  const parsedDate = new Date(value);

  return Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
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

type TransactionEditSheetProps = {
  expensesPeriodId?: string | null;
  incomePeriodId?: string | null;
};

export const TransactionEditSheet = forwardRef<TransactionEditSheetRef, TransactionEditSheetProps>(
  function TransactionEditSheet({ expensesPeriodId = null, incomePeriodId = null }, ref) {
  const sheetRef = useRef<AppBottomSheetModalRef>(null);
  const editingTransactionRef = useRef<EditableTransaction | null>(null);
  const snapPoints = useMemo(() => ['92%'], []);
  const applyInvalidateScope = useCallback(() => {
    setExpensesInvalidateScope(expensesPeriodId);
    setIncomeInvalidateScope(incomePeriodId);
  }, [expensesPeriodId, incomePeriodId]);

  const { data: incomeSettings, isLoading: isIncomeSettingsLoading } = useIncomeSettingsQuery();
  const { data: expenseSettings, isLoading: isExpenseSettingsLoading } = useExpenseSettingsQuery();
  const { data: expensesOverview, isLoading: isExpensesOverviewLoading } =
    useExpensesOverviewQuery(expensesPeriodId ?? undefined);
  const updateIncomeMutation = useUpdateIncomeTransactionMutation();
  const updateExpenseMutation = useUpdateExpenseTransactionMutation();
  const deleteTransactionMutation = useDeleteTransactionMutation();

  const [transactionType, setTransactionType] = useState<TransactionType>('expense');
  const [expenseKind, setExpenseKind] = useState<ExpenseKind>('category');
  const [amountDraft, setAmountDraft] = useState('');
  const [commentDraft, setCommentDraft] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedObligationId, setSelectedObligationId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [isAndroidDatePickerVisible, setIsAndroidDatePickerVisible] = useState(false);
  const [isDeleteConfirmVisible, setIsDeleteConfirmVisible] = useState(false);

  const obligations = expensesOverview?.obligations ?? [];
  const categories =
    transactionType === 'income'
      ? incomeSettings?.categories ?? []
      : expenseSettings?.categories ?? [];
  const isCategoryOptionsLoading =
    transactionType === 'income' ? isIncomeSettingsLoading : isExpenseSettingsLoading;

  const resetForm = useCallback(() => {
    editingTransactionRef.current = null;
    setTransactionType('expense');
    setExpenseKind('category');
    setAmountDraft('');
    setCommentDraft('');
    setSelectedCategoryId(null);
    setSelectedObligationId(null);
    setSelectedDate(new Date());
    setIsAndroidDatePickerVisible(false);
  }, []);

  const populateForm = useCallback((transaction: EditableTransaction) => {
    editingTransactionRef.current = transaction;
    setTransactionType(transaction.type);
    setExpenseKind(transaction.obligationId ? 'obligation' : 'category');
    setAmountDraft(String(Math.round(transaction.amount)));
    setCommentDraft(transaction.comment ?? '');
    setSelectedCategoryId(transaction.categoryId);
    setSelectedObligationId(transaction.obligationId);
    setSelectedDate(parseDateValue(transaction.receivedDate));
    setIsAndroidDatePickerVisible(false);
  }, []);

  useImperativeHandle(ref, () => ({
    open(transaction: EditableTransaction) {
      populateForm(transaction);
      sheetRef.current?.present();
    },
  }));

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

  const handleSave = useCallback(async () => {
    const transaction = editingTransactionRef.current;

    if (!transaction) {
      return;
    }

    const amount = parseAmountInput(amountDraft);

    if (amount === null || amount <= 0) {
      showErrorToast({ text1: 'Ошибка', text2: 'Введите сумму операции.' });
      return;
    }

    applyInvalidateScope();

    if (transactionType === 'income') {
      if (!selectedCategoryId) {
        showErrorToast({ text1: 'Ошибка', text2: 'Выберите категорию.' });
        return;
      }

      await updateIncomeMutation.mutateAsync({
        id: transaction.id,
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

      await updateExpenseMutation.mutateAsync({
        id: transaction.id,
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

      await updateExpenseMutation.mutateAsync({
        id: transaction.id,
        amount,
        categoryId: selectedCategoryId,
        comment: commentDraft.trim() || null,
        transactionDate: toIsoDate(selectedDate),
      });
    }

    sheetRef.current?.dismiss();
    showSuccessToast({ text1: 'Готово', text2: 'Операция обновлена.' });
  }, [
    amountDraft,
    commentDraft,
    expenseKind,
    selectedCategoryId,
    selectedDate,
    selectedObligationId,
    transactionType,
    applyInvalidateScope,
    updateExpenseMutation,
    updateIncomeMutation,
  ]);

  const confirmDeleteTransaction = useCallback(async () => {
    const transaction = editingTransactionRef.current;

    if (!transaction) {
      return;
    }

    applyInvalidateScope();
    await deleteTransactionMutation.mutateAsync(transaction.id);
    setIsDeleteConfirmVisible(false);
    sheetRef.current?.dismiss();
    showSuccessToast({ text1: 'Готово', text2: 'Операция удалена.' });
  }, [applyInvalidateScope, deleteTransactionMutation]);

  const handleDelete = useCallback(() => {
    if (!editingTransactionRef.current) {
      return;
    }

    if (Platform.OS === 'web') {
      setIsDeleteConfirmVisible(true);
      return;
    }

    Alert.alert('Удалить операцию?', 'Это действие нельзя отменить.', [
      { style: 'cancel', text: 'Отмена' },
      {
        style: 'destructive',
        text: 'Удалить',
        onPress: () => {
          void confirmDeleteTransaction();
        },
      },
    ]);
  }, [confirmDeleteTransaction]);

  const isSubmitting =
    updateIncomeMutation.isPending ||
    updateExpenseMutation.isPending ||
    deleteTransactionMutation.isPending;

  return (
    <>
    <ConfirmDialog
      cancelLabel="Отмена"
      confirmLabel="Удалить"
      destructive
      isConfirming={deleteTransactionMutation.isPending}
      message="Это действие нельзя отменить."
      title="Удалить операцию?"
      visible={isDeleteConfirmVisible}
      onCancel={() => setIsDeleteConfirmVisible(false)}
      onConfirm={() => {
        void confirmDeleteTransaction();
      }}
    />
    <AppBottomSheetModal
      ref={sheetRef}
      snapPoints={snapPoints}
      onDismiss={resetForm}
      backdropComponent={renderBackdrop}
      handleIndicatorStyle={{ backgroundColor: ZhanekoColors.textMuted }}
      backgroundStyle={{ backgroundColor: ZhanekoColors.bottomSheetBg }}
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
              Редактировать операцию
            </Heading>
            <Pressable
              onPress={() => sheetRef.current?.dismiss()}
              className="h-10 w-10 items-center justify-center rounded-full bg-background-50"
            >
              <Feather name="x" size={18} color={ZhanekoColors.icon} />
            </Pressable>
          </Box>

          <Box className="rounded-2xl border border-outline-200 bg-background-50 px-4 py-4">
            <Text className="text-sm text-typography-500">Тип операции</Text>
            <Text className="text-base font-medium text-typography-900">
              {transactionType === 'income'
                ? 'Доход'
                : expenseKind === 'obligation'
                  ? 'Расход · обязательный платёж'
                  : 'Расход · категория'}
            </Text>
          </Box>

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
                <Text className="text-sm text-typography-500">Загружаем категории...</Text>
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
              {isExpensesOverviewLoading ? (
                <Text className="text-sm text-typography-500">Загружаем платежи...</Text>
              ) : obligations.length ? (
                obligations.map((obligation) => (
                  <ObligationOption
                    key={obligation.id}
                    obligation={obligation}
                    isSelected={selectedObligationId === obligation.id}
                    onPress={() => setSelectedObligationId(obligation.id)}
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
              void handleSave();
            }}
            disabled={
              isSubmitting ||
              (transactionType === 'income' && (isCategoryOptionsLoading || !categories.length)) ||
              (transactionType === 'expense' &&
                expenseKind === 'category' &&
                (isCategoryOptionsLoading || !categories.length)) ||
              (transactionType === 'expense' &&
                expenseKind === 'obligation' &&
                (isExpensesOverviewLoading || !obligations.length))
            }
          >
            <ButtonText>{isSubmitting ? 'Сохраняем...' : 'Сохранить изменения'}</ButtonText>
          </Button>

          <Button
            size="lg"
            action="negative"
            variant="outline"
            onPress={handleDelete}
            disabled={isSubmitting}
          >
            <ButtonText>Удалить операцию</ButtonText>
          </Button>
        </VStack>
      </BottomSheetScrollView>
    </AppBottomSheetModal>
    </>
  );
});
