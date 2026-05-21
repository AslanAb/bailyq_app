import Feather from '@expo/vector-icons/Feather';
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { Input, InputField } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import {
  getIncomeCategoryBackgroundColor,
  getIncomeCategoryColor,
  resolveIncomeCategoryIcon,
} from '@/src/features/income/income-category-ui';
import { useCreateIncomeTransactionMutation } from '@/src/features/income/income.mutations';
import { useIncomeOverviewQuery, useIncomeSettingsQuery } from '@/src/features/income/income.queries';
import { IncomeCategory } from '@/src/features/income/income.types';
import {
  parseAmountInput,
  sanitizeAmountInput,
} from '@/src/features/expenses/obligation-planning';
import { formatReportingPeriodStartLabel } from '@/src/features/reporting-period/reporting-period.repository';
import { formatCurrency } from '@/src/lib/formatters';
import { showErrorToast, showSuccessToast } from '@/src/lib/toast';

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

function formatIncomeDate(value: string | null) {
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

function IncomeCategoryOption({
  category,
  isSelected,
  onPress,
}: {
  category: IncomeCategory;
  isSelected: boolean;
  onPress: () => void;
}) {
  const iconName = resolveIncomeCategoryIcon(category);
  const iconColor = getIncomeCategoryColor(category);
  const iconBackgroundColor = getIncomeCategoryBackgroundColor(category);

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
        <Text className="flex-1 text-base text-typography-900">{category.title}</Text>
        {isSelected ? <Feather name="check" size={18} color="#2563eb" /> : null}
      </Box>
    </Pressable>
  );
}

export default function IncomeScreen() {
  const { data, error, isLoading, isRefetching } = useIncomeOverviewQuery();
  const { data: settings } = useIncomeSettingsQuery();
  const createIncomeTransactionMutation = useCreateIncomeTransactionMutation();
  const incomeSheetRef = useRef<BottomSheetModal>(null);
  const incomeSheetSnapPoints = useMemo(() => ['88%'], []);
  const [amountDraft, setAmountDraft] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [isAndroidDatePickerVisible, setIsAndroidDatePickerVisible] = useState(false);

  const defaultCategoryId = useMemo(() => {
    const salaryCategory = settings?.categories.find((item) => item.slug === 'salary');
    return salaryCategory?.id ?? settings?.categories[0]?.id ?? null;
  }, [settings?.categories]);

  useEffect(() => {
    if (error && !isNoDataError(error)) {
      Alert.alert('Ошибка', error.message);
    }
  }, [error]);

  useEffect(() => {
    if (createIncomeTransactionMutation.error) {
      showErrorToast({
        text1: 'Ошибка',
        text2: createIncomeTransactionMutation.error.message,
      });
    }
  }, [createIncomeTransactionMutation.error]);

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

  const openIncomeSheet = useCallback(() => {
    setAmountDraft('');
    setSelectedCategoryId(defaultCategoryId);
    setSelectedDate(new Date());
    setIsAndroidDatePickerVisible(false);
    incomeSheetRef.current?.present();
  }, [defaultCategoryId]);

  const handleDateChange = useCallback((event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') {
      setIsAndroidDatePickerVisible(false);
    }

    if (event.type === 'dismissed' || !date) {
      return;
    }

    setSelectedDate(date);
  }, []);

  const handleCreateIncome = useCallback(async () => {
    const amount = parseAmountInput(amountDraft);

    if (amount === null || amount <= 0) {
      showErrorToast({
        text1: 'Ошибка',
        text2: 'Введите сумму дохода.',
      });
      return;
    }

    if (!selectedCategoryId) {
      showErrorToast({
        text1: 'Ошибка',
        text2: 'Выберите вид дохода.',
      });
      return;
    }

    await createIncomeTransactionMutation.mutateAsync({
      amount,
      categoryId: selectedCategoryId,
      transactionDate: toIsoDate(selectedDate),
    });

    incomeSheetRef.current?.dismiss();
    showSuccessToast({
      text1: 'Готово',
      text2: 'Доход сохранён. Он попадёт в отчётный период, когда вы его начнёте.',
    });
  }, [amountDraft, createIncomeTransactionMutation, selectedCategoryId, selectedDate]);

  return (
    <SafeAreaView className="flex-1 bg-background-0">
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
                Доходы
              </Heading>
              <Box className="flex-row items-center">
                <Pressable
                  onPress={openIncomeSheet}
                  className="mr-2 h-10 w-10 items-center justify-center rounded-full bg-primary-500"
                  accessibilityLabel="Добавить доход"
                >
                  <Feather name="plus" size={20} color="#ffffff" />
                </Pressable>
                <Pressable
                  onPress={() => router.push('/income-settings')}
                  className="h-10 w-10 items-center justify-center rounded-full bg-background-100"
                >
                  <Feather name="settings" size={18} color="#111827" />
                </Pressable>
              </Box>
            </Box>
            <Text className="text-sm text-typography-500">
              {isLoading
                ? 'Загружаем доходы...'
                : isRefetching
                  ? 'Обновляем доходы в фоне...'
                  : 'Можно внести зарплату до начала отчётного периода — она привяжется автоматически.'}
            </Text>
          </VStack>

          <VStack space="md">
            <Heading size="lg" className="text-typography-900">
              Поступления
            </Heading>

            {data?.incomes?.length ? (
              data.incomes.map((item) => (
                <Box
                  key={item.id}
                  className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-4"
                >
                  <VStack space="xs">
                    <Box className="flex-row items-center justify-between">
                      <Text className="flex-1 text-base text-typography-900">{item.title}</Text>
                      {!item.periodId ? (
                        <Box className="rounded-full bg-amber-100 px-2 py-1">
                          <Text className="text-xs text-amber-800">Ожидает периода</Text>
                        </Box>
                      ) : null}
                    </Box>
                    <Heading size="lg" className="text-typography-900">
                      {formatCurrency(item.amount)}
                    </Heading>
                    <Text className="text-sm text-typography-500">
                      Дата получения: {formatIncomeDate(item.receivedDate)}
                    </Text>
                  </VStack>
                </Box>
              ))
            ) : (
              <Box className="rounded-2xl border border-dashed border-outline-300 bg-background-50 px-5 py-5">
                <VStack space="sm">
                  <Text className="text-sm text-typography-500">
                    Доходных операций пока нет.
                  </Text>
                  <Button size="md" action="primary" onPress={openIncomeSheet}>
                    <ButtonText>Добавить доход</ButtonText>
                  </Button>
                </VStack>
              </Box>
            )}
          </VStack>
        </VStack>
      </ScrollView>

      <BottomSheetModal
        ref={incomeSheetRef}
        snapPoints={incomeSheetSnapPoints}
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
                Новый доход
              </Heading>
              <Pressable
                onPress={() => incomeSheetRef.current?.dismiss()}
                className="h-10 w-10 items-center justify-center rounded-full bg-background-50"
              >
                <Feather name="x" size={18} color="#111827" />
              </Pressable>
            </Box>

            <Text className="text-sm text-typography-500">
              Если отчётный период ещё не начат, доход сохранится без него. При старте периода с той
              же датой или позже он автоматически попадёт в новый ОП, даже если был привязан к
              другому.
            </Text>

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
              <Text className="text-sm text-typography-500">Дата получения</Text>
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

            <VStack space="sm">
              <Text className="text-sm text-typography-500">Вид дохода</Text>
              {settings?.categories.length ? (
                settings.categories.map((category) => (
                  <IncomeCategoryOption
                    key={category.id}
                    category={category}
                    isSelected={selectedCategoryId === category.id}
                    onPress={() => setSelectedCategoryId(category.id)}
                  />
                ))
              ) : (
                <Text className="text-sm text-typography-500">
                  Сначала добавьте виды дохода в настройках.
                </Text>
              )}
            </VStack>

            <Button
              size="lg"
              action="primary"
              onPress={() => {
                void handleCreateIncome();
              }}
              disabled={createIncomeTransactionMutation.isPending || !settings?.categories.length}
            >
              <ButtonText>
                {createIncomeTransactionMutation.isPending ? 'Сохраняем...' : 'Сохранить доход'}
              </ButtonText>
            </Button>
          </VStack>
        </BottomSheetScrollView>
      </BottomSheetModal>
    </SafeAreaView>
  );
}
