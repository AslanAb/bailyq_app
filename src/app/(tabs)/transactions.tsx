import Feather from '@expo/vector-icons/Feather';
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { Alert, Platform, Pressable, RefreshControl, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { Input, InputField } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import {
  getExpenseEntityBackgroundColor,
  getExpenseEntityColor,
  resolveExpenseCategoryIcon,
  resolveObligationTypeIcon,
} from '@/src/features/expenses/expenses-category-ui';
import { useExpenseSettingsQuery, useExpensesOverviewQuery } from '@/src/features/expenses/expenses.queries';
import { ExpenseCategory, Obligation } from '@/src/features/expenses/expenses.types';
import {
  formatAmountInputValue,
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
import {
  useCreateExpenseTransactionMutation,
  useCreateIncomeTransactionMutation,
  useDeleteTransactionMutation,
  useUpdateExpenseTransactionMutation,
  useUpdateIncomeTransactionMutation,
} from '@/src/features/transactions/transactions.mutations';
import { useTransactionsOverviewQuery } from '@/src/features/transactions/transactions.queries';
import { useScreenRefresh } from '@/src/hooks/use-screen-refresh';
import { WebDateInput } from '@/src/components/web-date-input';
import { TransactionItem, TransactionType } from '@/src/features/transactions/transactions.types';
import { formatCurrency } from '@/src/lib/formatters';
import { showErrorToast, showSuccessToast } from '@/src/lib/toast';

type FilterType = 'all' | TransactionType;
type ExpenseKind = 'category' | 'obligation';

const TRANSACTIONS_PAGE_SIZE = 5;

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

function parseIsoDateToLocal(value: string | null) {
  if (!value) {
    return new Date();
  }

  const parsedDate = new Date(`${value.slice(0, 10)}T00:00:00`);

  return Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
}

function formatTransactionDate(value: string | null) {
  if (!value) {
    return 'Дата не указана';
  }

  const parsedDate = new Date(`${value.slice(0, 10)}T00:00:00`);

  if (Number.isNaN(parsedDate.getTime())) {
    return 'Дата не указана';
  }

  return new Intl.DateTimeFormat('ru-RU', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  }).format(parsedDate);
}

function FilterChip({
  isSelected,
  label,
  onPress,
}: {
  isSelected: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      className="rounded-full px-4 py-2"
      style={{
        backgroundColor: isSelected ? '#2563eb' : '#f3f4f6',
      }}
    >
      <Text className="text-sm" style={{ color: isSelected ? '#ffffff' : '#374151' }}>
        {label}
      </Text>
    </Pressable>
  );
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
        borderColor: isSelected ? '#2563eb' : '#e5e7eb',
        backgroundColor: isSelected ? '#dbeafe' : '#ffffff',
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
        {isSelected ? <Feather name="check" size={18} color="#2563eb" /> : null}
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
        <VStack space="xs" className="flex-1">
          <Text className="text-base text-typography-900">{obligation.name}</Text>
          <Text className="text-sm text-typography-500">
            {obligationType?.name || 'Обязательный платёж'}
          </Text>
        </VStack>
        {isSelected ? <Feather name="check" size={18} color="#2563eb" /> : null}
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

function TransactionCard({ item, onEdit }: { item: TransactionItem; onEdit: () => void }) {
  const isIncome = item.type === 'income';
  const iconSource = {
    color: item.categoryColor,
    icon: item.categoryIcon,
    slug: item.categorySlug,
  };
  const iconName = item.obligationId
    ? ('credit-card' as const)
    : isIncome
      ? resolveIncomeCategoryIcon(iconSource)
      : resolveExpenseCategoryIcon(iconSource);
  const iconColor = item.obligationId
    ? '#2563eb'
    : isIncome
      ? getIncomeCategoryColor(iconSource)
      : getExpenseEntityColor(iconSource);
  const iconBackgroundColor = item.obligationId
    ? '#dbeafe'
    : isIncome
      ? getIncomeCategoryBackgroundColor(iconSource)
      : getExpenseEntityBackgroundColor(iconSource);

  return (
    <Box className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-4">
      <Box className="flex-row items-start">
        <Box
          className="mr-3 h-12 w-12 items-center justify-center rounded-2xl"
          style={{ backgroundColor: iconBackgroundColor }}
        >
          <Feather name={iconName} size={18} color={iconColor} />
        </Box>

        <VStack space="xs" className="flex-1">
          <Box className="flex-row items-start justify-between">
            <VStack space="xs" className="flex-1 pr-2">
              <Text className="text-base text-typography-900">{item.title}</Text>
              <Text className="text-sm text-typography-500">
                {formatTransactionDate(item.receivedDate)}
              </Text>
              {item.obligationName ? (
                <Text className="text-sm text-typography-500">
                  Обязательный платёж: {item.obligationName}
                </Text>
              ) : null}
              {item.comment ? (
                <Text className="text-sm text-typography-500">{item.comment}</Text>
              ) : null}
            </VStack>

            <VStack space="xs" className="items-end">
              <Pressable
                onPress={onEdit}
                className="h-8 w-8 items-center justify-center rounded-full bg-background-100"
                accessibilityLabel="Редактировать операцию"
              >
                <Feather name="edit-2" size={16} color="#111827" />
              </Pressable>
              <Text
                className="text-base font-semibold"
                style={{ color: isIncome ? '#16a34a' : '#dc2626' }}
              >
                {isIncome ? '+' : '-'}
                {formatCurrency(item.amount)}
              </Text>
              {!item.periodId ? (
                <Box className="rounded-full bg-amber-100 px-2 py-1">
                  <Text className="text-xs text-amber-800">Ожидает периода</Text>
                </Box>
              ) : null}
            </VStack>
          </Box>
        </VStack>
      </Box>
    </Box>
  );
}

function PeriodStartSkeleton() {
  return <Box className="h-4 w-36 rounded-full bg-background-100" />;
}

function SummaryCardSkeleton() {
  return (
    <Box className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-4">
      <VStack space="md">
        <Box className="flex-row">
          <VStack space="xs" className="flex-1">
            <Box className="h-4 w-16 rounded-full bg-background-100" />
            <Box className="h-6 w-24 rounded-full bg-background-100" />
          </VStack>
          <VStack space="xs" className="flex-1">
            <Box className="h-4 w-16 rounded-full bg-background-100" />
            <Box className="h-6 w-24 rounded-full bg-background-100" />
          </VStack>
        </Box>
        <Box className="border-t border-outline-200 pt-3">
          <Box className="h-4 w-28 rounded-full bg-background-100" />
          <Box className="mt-2 h-7 w-32 rounded-full bg-background-100" />
        </Box>
      </VStack>
    </Box>
  );
}

function FilterChipSkeleton() {
  return <Box className="h-10 w-24 rounded-full bg-background-100" />;
}

function TransactionCardSkeleton() {
  return (
    <Box className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-4">
      <Box className="flex-row items-start">
        <Box className="mr-3 h-12 w-12 rounded-2xl bg-background-100" />
        <VStack space="xs" className="flex-1">
          <Box className="flex-row items-start justify-between">
            <VStack space="xs" className="flex-1 pr-2">
              <Box className="h-5 w-32 rounded-full bg-background-100" />
              <Box className="h-4 w-28 rounded-full bg-background-100" />
              <Box className="h-4 w-36 rounded-full bg-background-100" />
            </VStack>
            <VStack space="xs" className="items-end">
              <Box className="h-8 w-8 rounded-full bg-background-100" />
              <Box className="h-5 w-20 rounded-full bg-background-100" />
            </VStack>
          </Box>
        </VStack>
      </Box>
    </Box>
  );
}

export default function TransactionsScreen() {
  const { data, error, isLoading, refetch } = useTransactionsOverviewQuery();
  const {
    data: incomeSettings,
    isLoading: isIncomeSettingsLoading,
    refetch: refetchIncomeSettings,
  } = useIncomeSettingsQuery();
  const {
    data: expenseSettings,
    isLoading: isExpenseSettingsLoading,
    refetch: refetchExpenseSettings,
  } = useExpenseSettingsQuery();
  const {
    data: expensesOverview,
    isLoading: isExpensesOverviewLoading,
    refetch: refetchExpensesOverview,
  } = useExpensesOverviewQuery();
  const createIncomeMutation = useCreateIncomeTransactionMutation();
  const createExpenseMutation = useCreateExpenseTransactionMutation();
  const updateIncomeMutation = useUpdateIncomeTransactionMutation();
  const updateExpenseMutation = useUpdateExpenseTransactionMutation();
  const deleteTransactionMutation = useDeleteTransactionMutation();
  const sheetRef = useRef<BottomSheetModal>(null);
  const sheetSnapPoints = useMemo(() => ['92%'], []);
  const [editingTransaction, setEditingTransaction] = useState<TransactionItem | null>(null);
  const [filter, setFilter] = useState<FilterType>('all');
  const [currentPage, setCurrentPage] = useState(0);
  const [transactionType, setTransactionType] = useState<TransactionType>('expense');
  const [expenseKind, setExpenseKind] = useState<ExpenseKind>('category');
  const [amountDraft, setAmountDraft] = useState('');
  const [commentDraft, setCommentDraft] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedObligationId, setSelectedObligationId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [isAndroidDatePickerVisible, setIsAndroidDatePickerVisible] = useState(false);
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

  const filteredTransactions = useMemo(() => {
    if (!data?.transactions) {
      return [];
    }

    if (filter === 'all') {
      return data.transactions;
    }

    return data.transactions.filter((item) => item.type === filter);
  }, [data?.transactions, filter]);

  const totalPages = Math.max(1, Math.ceil(filteredTransactions.length / TRANSACTIONS_PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages - 1);
  const visibleTransactions = filteredTransactions.slice(
    safePage * TRANSACTIONS_PAGE_SIZE,
    safePage * TRANSACTIONS_PAGE_SIZE + TRANSACTIONS_PAGE_SIZE
  );
  const showPagination = filteredTransactions.length > TRANSACTIONS_PAGE_SIZE;

  const categories = transactionType === 'income'
    ? incomeSettings?.categories ?? []
    : expenseSettings?.categories ?? [];

  const obligations = expensesOverview?.obligations ?? [];
  const isCategoryOptionsLoading =
    transactionType === 'income' ? isIncomeSettingsLoading : isExpenseSettingsLoading;
  const isObligationOptionsLoading = isExpensesOverviewLoading;
  const isEditing = editingTransaction !== null;

  useEffect(() => {
    setCurrentPage(0);
  }, [filter]);

  useEffect(() => {
    if (currentPage > totalPages - 1) {
      setCurrentPage(totalPages - 1);
    }
  }, [currentPage, totalPages]);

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

  useEffect(() => {
    if (updateIncomeMutation.error) {
      showErrorToast({ text1: 'Ошибка', text2: updateIncomeMutation.error.message });
    }
  }, [updateIncomeMutation.error]);

  useEffect(() => {
    if (updateExpenseMutation.error) {
      showErrorToast({ text1: 'Ошибка', text2: updateExpenseMutation.error.message });
    }
  }, [updateExpenseMutation.error]);

  useEffect(() => {
    if (deleteTransactionMutation.error) {
      showErrorToast({ text1: 'Ошибка', text2: deleteTransactionMutation.error.message });
    }
  }, [deleteTransactionMutation.error]);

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

  const openCreateSheet = useCallback(
    (type: TransactionType = 'expense', obligation?: Obligation | null) => {
      setEditingTransaction(null);
      setTransactionType(type);
      setExpenseKind(obligation ? 'obligation' : 'category');
      setAmountDraft(
        obligation?.currentPeriodAmount
          ? String(Math.round(obligation.currentPeriodAmount))
          : ''
      );
      setCommentDraft('');
      setSelectedCategoryId(
        type === 'income' ? defaultIncomeCategoryId : defaultExpenseCategoryId
      );
      setSelectedObligationId(obligation?.id ?? null);
      setSelectedDate(new Date());
      setIsAndroidDatePickerVisible(false);
      sheetRef.current?.present();
    },
    [defaultExpenseCategoryId, defaultIncomeCategoryId]
  );

  const openEditSheet = useCallback((item: TransactionItem) => {
    setEditingTransaction(item);
    setTransactionType(item.type);
    setExpenseKind(item.obligationId ? 'obligation' : 'category');
    setAmountDraft(formatAmountInputValue(item.amount));
    setCommentDraft(item.comment ?? '');
    setSelectedCategoryId(item.categoryId);
    setSelectedObligationId(item.obligationId);
    setSelectedDate(parseIsoDateToLocal(item.receivedDate));
    setIsAndroidDatePickerVisible(false);
    sheetRef.current?.present();
  }, []);

  const handleDateChange = useCallback((event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') {
      setIsAndroidDatePickerVisible(false);
    }

    if (event.type === 'dismissed' || !date) {
      return;
    }

    setSelectedDate(date);
  }, []);

  const handleSaveTransaction = useCallback(async () => {
    const amount = parseAmountInput(amountDraft);

    if (amount === null || amount <= 0) {
      showErrorToast({ text1: 'Ошибка', text2: 'Введите сумму операции.' });
      return;
    }

    if (transactionType === 'income') {
      if (!selectedCategoryId) {
        showErrorToast({ text1: 'Ошибка', text2: 'Выберите категорию.' });
        return;
      }

      if (editingTransaction) {
        await updateIncomeMutation.mutateAsync({
          id: editingTransaction.id,
          amount,
          categoryId: selectedCategoryId,
          comment: commentDraft.trim() || null,
          transactionDate: toIsoDate(selectedDate),
        });
      } else {
        await createIncomeMutation.mutateAsync({
          amount,
          categoryId: selectedCategoryId,
          comment: commentDraft.trim() || null,
          transactionDate: toIsoDate(selectedDate),
        });
      }
    } else if (expenseKind === 'obligation') {
      if (!selectedObligationId) {
        showErrorToast({ text1: 'Ошибка', text2: 'Выберите обязательный платёж.' });
        return;
      }

      if (!data?.hasActivePeriod) {
        showErrorToast({
          text1: 'Ошибка',
          text2: 'Для оплаты обязательного платежа нужен активный отчётный период.',
        });
        return;
      }

      if (editingTransaction) {
        await updateExpenseMutation.mutateAsync({
          id: editingTransaction.id,
          amount,
          obligationId: selectedObligationId,
          comment: commentDraft.trim() || null,
          transactionDate: toIsoDate(selectedDate),
        });
      } else {
        await createExpenseMutation.mutateAsync({
          amount,
          obligationId: selectedObligationId,
          comment: commentDraft.trim() || null,
          transactionDate: toIsoDate(selectedDate),
        });
      }
    } else {
      if (!selectedCategoryId) {
        showErrorToast({ text1: 'Ошибка', text2: 'Выберите категорию.' });
        return;
      }

      if (editingTransaction) {
        await updateExpenseMutation.mutateAsync({
          id: editingTransaction.id,
          amount,
          categoryId: selectedCategoryId,
          comment: commentDraft.trim() || null,
          transactionDate: toIsoDate(selectedDate),
        });
      } else {
        await createExpenseMutation.mutateAsync({
          amount,
          categoryId: selectedCategoryId,
          comment: commentDraft.trim() || null,
          transactionDate: toIsoDate(selectedDate),
        });
      }
    }

    sheetRef.current?.dismiss();
    showSuccessToast({
      text1: 'Готово',
      text2: editingTransaction
        ? 'Операция обновлена.'
        : transactionType === 'income'
          ? 'Доход сохранён.'
          : expenseKind === 'obligation'
            ? 'Оплата обязательного платежа сохранена.'
            : 'Расход сохранён.',
    });
  }, [
    amountDraft,
    commentDraft,
    createExpenseMutation,
    createIncomeMutation,
    data?.hasActivePeriod,
    editingTransaction,
    expenseKind,
    selectedCategoryId,
    selectedDate,
    selectedObligationId,
    transactionType,
    updateExpenseMutation,
    updateIncomeMutation,
  ]);

  const handleDeleteTransaction = useCallback(() => {
    if (!editingTransaction) {
      return;
    }

    Alert.alert('Удалить операцию?', 'Это действие нельзя отменить.', [
      { style: 'cancel', text: 'Отмена' },
      {
        style: 'destructive',
        text: 'Удалить',
        onPress: () => {
          void (async () => {
            await deleteTransactionMutation.mutateAsync(editingTransaction.id);
            sheetRef.current?.dismiss();
            showSuccessToast({
              text1: 'Готово',
              text2: 'Операция удалена.',
            });
          })();
        },
      },
    ]);
  }, [deleteTransactionMutation, editingTransaction]);

  const isSubmitting =
    createIncomeMutation.isPending ||
    createExpenseMutation.isPending ||
    updateIncomeMutation.isPending ||
    updateExpenseMutation.isPending ||
    deleteTransactionMutation.isPending;

  return (
    <SafeAreaView className="flex-1 bg-background-0">
      <ScrollView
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
            tintColor="#2563eb"
            colors={['#2563eb']}
            progressViewOffset={12}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <VStack space="lg">
          <Box className="flex-row items-center justify-between">
            <VStack space="xs" className="flex-1 pr-3">
              <Heading size="2xl" className="text-typography-900">
                Транзакции
              </Heading>
              {isLoading ? (
                <PeriodStartSkeleton />
              ) : !data?.hasActivePeriod ? (
                <Text className="text-sm text-typography-500">
                  Начните отчётный период, чтобы записывать транзакции.
                </Text>
              ) : null}
            </VStack>

            <Pressable
              onPress={() => openCreateSheet('expense')}
              className="h-10 w-10 items-center justify-center rounded-full bg-primary-500"
              accessibilityLabel="Добавить транзакцию"
            >
              <Feather name="plus" size={20} color="#ffffff" />
            </Pressable>
          </Box>

          {!isLoading && data?.hasActivePeriod && data.activePeriodStartDate ? (
            <Text className="text-sm text-typography-500">
              С {formatReportingPeriodStartLabel(data.activePeriodStartDate)}
            </Text>
          ) : null}

          {isLoading ? (
            <SummaryCardSkeleton />
          ) : (
            <Box className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-4">
              <VStack space="md">
                <Box className="flex-row">
                  <VStack space="xs" className="flex-1">
                    <Text className="text-sm text-typography-500">Доходы</Text>
                    <Text className="text-lg font-semibold text-success-600">
                      +{formatCurrency(data?.totalIncome ?? 0)}
                    </Text>
                  </VStack>
                  <VStack space="xs" className="flex-1">
                    <Text className="text-sm text-typography-500">Расходы</Text>
                    <Text className="text-lg font-semibold text-error-600">
                      -{formatCurrency(data?.totalExpense ?? 0)}
                    </Text>
                  </VStack>
                </Box>
                <Box className="border-t border-outline-200 pt-3">
                  <Text className="text-sm text-typography-500">Баланс периода</Text>
                  <Heading size="lg" className="text-typography-900">
                    {formatCurrency(data?.balance ?? 0)}
                  </Heading>
                </Box>
              </VStack>
            </Box>
          )}

          {isLoading ? (
            <Box className="flex-row flex-wrap gap-2">
              <FilterChipSkeleton />
              <FilterChipSkeleton />
              <FilterChipSkeleton />
            </Box>
          ) : (
            <Box className="flex-row flex-wrap gap-2">
              <FilterChip
                label="Все"
                isSelected={filter === 'all'}
                onPress={() => setFilter('all')}
              />
              <FilterChip
                label="Доходы"
                isSelected={filter === 'income'}
                onPress={() => setFilter('income')}
              />
              <FilterChip
                label="Расходы"
                isSelected={filter === 'expense'}
                onPress={() => setFilter('expense')}
              />
            </Box>
          )}

          <VStack space="md">
            {isLoading ? (
              <>
                <TransactionCardSkeleton />
                <TransactionCardSkeleton />
                <TransactionCardSkeleton />
              </>
            ) : filteredTransactions.length ? (
              <>
                {visibleTransactions.map((item) => (
                  <TransactionCard key={item.id} item={item} onEdit={() => openEditSheet(item)} />
                ))}

                {showPagination ? (
                  <Box className="flex-row items-center justify-between gap-3">
                    <Button
                      size="md"
                      variant="outline"
                      action="secondary"
                      className="flex-1"
                      onPress={() => setCurrentPage((page) => Math.max(0, page - 1))}
                      disabled={safePage === 0}
                    >
                      <ButtonText>Назад</ButtonText>
                    </Button>

                    <Text className="text-sm text-typography-500">
                      {safePage + 1} / {totalPages}
                    </Text>

                    <Button
                      size="md"
                      variant="outline"
                      action="secondary"
                      className="flex-1"
                      onPress={() =>
                        setCurrentPage((page) => Math.min(totalPages - 1, page + 1))
                      }
                      disabled={safePage >= totalPages - 1}
                    >
                      <ButtonText>Вперёд</ButtonText>
                    </Button>
                  </Box>
                ) : null}
              </>
            ) : (
              <Box className="rounded-2xl border border-dashed border-outline-300 bg-background-50 px-5 py-5">
                <VStack space="sm">
                  <Text className="text-sm text-typography-500">
                    {filter === 'all'
                      ? data?.hasActivePeriod
                        ? 'Операций пока нет.'
                        : 'Отчётный период не начат. Начните его, чтобы записывать транзакции.'
                      : filter === 'income'
                        ? 'Доходов пока нет.'
                        : 'Расходов пока нет.'}
                  </Text>
                  <Button size="md" action="primary" onPress={() => openCreateSheet(filter === 'income' ? 'income' : 'expense')}>
                    <ButtonText>Добавить операцию</ButtonText>
                  </Button>
                </VStack>
              </Box>
            )}
          </VStack>
        </VStack>
      </ScrollView>

      <BottomSheetModal
        ref={sheetRef}
        snapPoints={sheetSnapPoints}
        onDismiss={() => setEditingTransaction(null)}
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
                {isEditing ? 'Редактировать операцию' : 'Новая операция'}
              </Heading>
              <Pressable
                onPress={() => sheetRef.current?.dismiss()}
                className="h-10 w-10 items-center justify-center rounded-full bg-background-50"
              >
                <Feather name="x" size={18} color="#111827" />
              </Pressable>
            </Box>

            {!isEditing ? (
              <Box className="flex-row rounded-2xl bg-background-100 p-1">
                <Pressable
                  onPress={() => {
                    setTransactionType('income');
                    setSelectedCategoryId(defaultIncomeCategoryId);
                  }}
                  className="flex-1 rounded-xl px-3 py-3"
                  style={{
                    backgroundColor: transactionType === 'income' ? '#ffffff' : 'transparent',
                  }}
                >
                  <Text
                    className="text-center text-sm font-medium"
                    style={{ color: transactionType === 'income' ? '#2563eb' : '#6b7280' }}
                  >
                    Доход
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setTransactionType('expense');
                    setSelectedCategoryId(defaultExpenseCategoryId);
                  }}
                  className="flex-1 rounded-xl px-3 py-3"
                  style={{
                    backgroundColor: transactionType === 'expense' ? '#ffffff' : 'transparent',
                  }}
                >
                  <Text
                    className="text-center text-sm font-medium"
                    style={{ color: transactionType === 'expense' ? '#2563eb' : '#6b7280' }}
                  >
                    Расход
                  </Text>
                </Pressable>
              </Box>
            ) : (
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
            )}

            <Text className="text-sm text-typography-500">
              {transactionType === 'income'
                ? data?.hasActivePeriod
                  ? 'Доход попадёт в текущий отчётный период.'
                  : 'ОП не начат — доход сохранится без периода и привяжется при его старте.'
                : expenseKind === 'obligation'
                  ? data?.hasActivePeriod
                    ? 'Оплата обязательного платежа будет привязана к текущему отчётному периоду.'
                    : 'Для оплаты обязательного платежа сначала начните отчётный период на главной.'
                  : data?.hasActivePeriod
                    ? 'Расход попадёт в текущий отчётный период.'
                    : 'ОП не начат — расход сохранится без периода и привяжется при его старте.'}
            </Text>

            {transactionType === 'expense' && !isEditing ? (
              <Box className="flex-row rounded-2xl bg-background-100 p-1">
                <Pressable
                  onPress={() => {
                    setExpenseKind('category');
                    setSelectedObligationId(null);
                    setSelectedCategoryId(defaultExpenseCategoryId);
                  }}
                  className="flex-1 rounded-xl px-3 py-3"
                  style={{
                    backgroundColor: expenseKind === 'category' ? '#ffffff' : 'transparent',
                  }}
                >
                  <Text
                    className="text-center text-sm font-medium"
                    style={{ color: expenseKind === 'category' ? '#2563eb' : '#6b7280' }}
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
                    backgroundColor: expenseKind === 'obligation' ? '#ffffff' : 'transparent',
                  }}
                >
                  <Text
                    className="text-center text-sm font-medium"
                    style={{ color: expenseKind === 'obligation' ? '#2563eb' : '#6b7280' }}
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
                <Box className="rounded-2xl border border-outline-200 bg-background-0 px-2 py-2">
                  <DateTimePicker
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
                    onPress={() => setIsAndroidDatePickerVisible(true)}
                    className="rounded-2xl border border-outline-200 bg-background-0 px-4 py-4"
                  >
                    <Box className="flex-row items-center justify-between">
                      <Text className="text-base text-typography-900">
                        {formatReportingPeriodStartLabel(toIsoDate(selectedDate))}
                      </Text>
                      <Feather name="calendar" size={18} color="#2563eb" />
                    </Box>
                  </Pressable>

                  {isAndroidDatePickerVisible ? (
                    <DateTimePicker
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
                        if (!isEditing && obligation.currentPeriodAmount) {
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
                {isSubmitting ? 'Сохраняем...' : isEditing ? 'Сохранить изменения' : 'Сохранить'}
              </ButtonText>
            </Button>

            {isEditing ? (
              <Button
                size="lg"
                action="negative"
                variant="outline"
                onPress={handleDeleteTransaction}
                disabled={isSubmitting}
              >
                <ButtonText>Удалить операцию</ButtonText>
              </Button>
            ) : null}
          </VStack>
        </BottomSheetScrollView>
      </BottomSheetModal>
    </SafeAreaView>
  );
}
