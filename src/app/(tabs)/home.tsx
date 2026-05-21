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
import { Image } from 'expo-image';

import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { useHomeDashboardQuery } from '@/src/features/home/home.queries';
import { formatReportingPeriodStartLabel, formatReportingPeriodTitleFromDate } from '@/src/features/reporting-period/reporting-period.repository';
import { useStartReportingPeriodMutation } from '@/src/features/reporting-period/reporting-period.mutations';
import { formatCurrency } from '@/src/lib/formatters';
import { supabase } from '@/src/lib/supabase';
import { showErrorToast, showSuccessToast } from '@/src/lib/toast';

function toIsoDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

export default function HomeScreen() {
  const { data, error, isLoading, isRefetching } = useHomeDashboardQuery();
  const startReportingPeriodMutation = useStartReportingPeriodMutation();
  const periodSheetRef = useRef<BottomSheetModal>(null);
  const periodSheetSnapPoints = useMemo(() => ['72%'], []);
  const [selectedStartDate, setSelectedStartDate] = useState(new Date());
  const [isAndroidDatePickerVisible, setIsAndroidDatePickerVisible] = useState(false);
  const selectedPeriodTitle = useMemo(
    () => formatReportingPeriodTitleFromDate(selectedStartDate),
    [selectedStartDate]
  );

  const avatarUrl = useMemo(() => {
    if (!data?.avatarPath) {
      return null;
    }

    const publicUrl = supabase.storage.from('avatars').getPublicUrl(data.avatarPath).data.publicUrl;
    return `${publicUrl}?t=${data?.avatarPath}`;
  }, [data?.avatarPath]);

  useEffect(() => {
    if (error) {
      Alert.alert('Ошибка', error.message);
    }
  }, [error]);

  useEffect(() => {
    if (startReportingPeriodMutation.error) {
      showErrorToast({
        text1: 'Ошибка',
        text2: startReportingPeriodMutation.error.message,
      });
    }
  }, [startReportingPeriodMutation.error]);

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

  const openPeriodSheet = useCallback(() => {
    setSelectedStartDate(new Date());
    setIsAndroidDatePickerVisible(false);
    periodSheetRef.current?.present();
  }, []);

  const handleDateChange = useCallback((event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === 'android') {
      setIsAndroidDatePickerVisible(false);
    }

    if (event.type === 'dismissed' || !date) {
      return;
    }

    setSelectedStartDate(date);
  }, []);

  const openAndroidDatePicker = useCallback(() => {
    setIsAndroidDatePickerVisible(true);
  }, []);

  const handleStartReportingPeriod = useCallback(async () => {
    await startReportingPeriodMutation.mutateAsync({
      startDate: toIsoDate(selectedStartDate),
    });

    periodSheetRef.current?.dismiss();
    showSuccessToast({
      text1: 'Готово',
      text2: 'Новый отчётный период начат.',
    });
  }, [selectedStartDate, startReportingPeriodMutation]);

  const stats = [
    {
      title: 'Сколько можно сегодня тратить',
      value: formatCurrency(data?.todaySpendable ?? 0),
    },
    {
      title: 'Сколько еще на балансе',
      value: formatCurrency(data?.currentBalance ?? 0),
    },
    {
      title: 'Сколько свободных денег',
      value: formatCurrency(data?.freeMoney ?? 0),
    },
    {
      title: 'Неприкосновенный остаток',
      value: formatCurrency(data?.safetyBuffer ?? 0),
    },
    {
      title: 'Обязательные платежи до зарплаты',
      value: formatCurrency(data?.mandatoryExpensesTotal ?? 0),
    },
    {
      title: 'Кредиты и рассрочки до зарплаты',
      value: formatCurrency(data?.debtObligationsTotal ?? 0),
    },
    {
      title: 'Kaspi Red до зарплаты',
      value: formatCurrency(data?.kaspiRedTotal ?? 0),
    },
  ];

  const activePeriod = data?.activeReportingPeriod;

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
          <Box className="rounded-3xl bg-primary-500 px-5 py-5">
            <Box className="flex-row items-center justify-between">
              <Box className="flex-row items-center">
                <Box className="mr-4 h-14 w-14 items-center justify-center overflow-hidden rounded-full">
                  {avatarUrl ? (
                    <Image
                      source={avatarUrl}
                      contentFit="cover"
                      contentPosition="center"
                      style={{ width: '100%', height: '100%' }}
                    />
                  ) : (
                    <Text className="text-lg font-bold text-primary-600">
                      {data?.avatarLetter ?? 'A'}
                    </Text>
                  )}
                </Box>

                <VStack space="xs">
                  <Text className="text-sm text-typography-100">Добро пожаловать</Text>
                  <Heading size="lg" className="text-typography-0">
                    {data?.nickname ?? 'Пользователь'}
                  </Heading>
                </VStack>
              </Box>

              <Box className="h-full">
                <Pressable
                  onPress={() => router.push('../profile')}
                  className="h-10 w-10 items-center justify-center rounded-full bg-background-0/20"
                >
                  <Feather name="settings" size={20} color="#ffffff" />
                </Pressable>
              </Box>
            </Box>
          </Box>

          <Box className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-4">
            <Box className="flex-row items-start justify-between">
              <VStack space="xs" className="flex-1 pr-3">
                <Text className="text-sm text-typography-500">Текущий отчётный период</Text>
                {activePeriod ? (
                  <>
                    <Heading size="md" className="text-typography-900">
                      {activePeriod.title}
                    </Heading>
                    <Text className="text-sm text-typography-500">
                      С {formatReportingPeriodStartLabel(activePeriod.startDate)}
                    </Text>
                  </>
                ) : (
                  <Text className="text-sm text-typography-500">
                    Период ещё не начат. Можно сначала внести зарплату и другие доходы — они
                    попадут в период, когда вы укажете дату его начала.
                  </Text>
                )}
              </VStack>

              <Pressable
                onPress={openPeriodSheet}
                className="h-10 w-10 items-center justify-center rounded-full bg-background-100"
                accessibilityLabel="Настройки отчётного периода"
              >
                <Feather name="calendar" size={18} color="#111827" />
              </Pressable>
            </Box>
          </Box>

          <Box className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-4">
            <Text className="text-sm text-typography-500">
              {isLoading
                ? 'Загружаем данные из Supabase...'
                : isRefetching
                  ? 'Обновляем кеш в фоне...'
                  : activePeriod
                    ? 'Аналитика считается в рамках текущего отчётного периода.'
                    : 'Можно внести зарплату и расходы — аналитика появится после начала отчётного периода.'}
            </Text>
            {!isLoading && data?.daysUntilSalary ? (
              <Text className="mt-2 text-sm text-typography-500">
                До плановой зарплаты: {data.daysUntilSalary} дн.
              </Text>
            ) : null}
          </Box>

          <VStack space="md">
            {stats.map((item) => (
              <Box
                key={item.title}
                className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-5"
              >
                <VStack space="xs">
                  <Text className="text-sm text-typography-500">{item.title}</Text>
                  <Heading size="xl" className="text-typography-900">
                    {item.value}
                  </Heading>
                </VStack>
              </Box>
            ))}
          </VStack>
        </VStack>
      </ScrollView>

      <BottomSheetModal
        ref={periodSheetRef}
        snapPoints={periodSheetSnapPoints}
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
                Начать отчётный период
              </Heading>
              <Pressable
                onPress={() => periodSheetRef.current?.dismiss()}
                className="h-10 w-10 items-center justify-center rounded-full bg-background-50"
              >
                <Feather name="x" size={18} color="#111827" />
              </Pressable>
            </Box>

            <Text className="text-sm text-typography-500">
              Выберите дату, когда пришла зарплата или другой основной доход. Это откроет новый
              отчётный период и автоматически закроет предыдущий. Все доходы и расходы с этой даты
              будут отнесены к новому периоду — даже если раньше были привязаны к другому. В одном
              календарном месяце может быть только один отчётный период.
            </Text>

            <Box className="rounded-2xl border border-outline-200 bg-background-50 px-4 py-4">
              <VStack space="xs">
                <Text className="text-sm text-typography-500">Название периода</Text>
                <Heading size="md" className="text-typography-900">
                  {selectedPeriodTitle}
                </Heading>
                <Text className="text-sm text-typography-500">
                  Дата начала: {formatReportingPeriodStartLabel(toIsoDate(selectedStartDate))}
                </Text>
              </VStack>
            </Box>

            {Platform.OS === 'ios' ? (
              <Box className="rounded-2xl border border-outline-200 bg-background-0 px-2 py-2">
                <DateTimePicker
                  value={selectedStartDate}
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
                  onPress={openAndroidDatePicker}
                  className="rounded-2xl border border-outline-200 bg-background-0 px-4 py-4"
                >
                  <Box className="flex-row items-center justify-between">
                    <VStack space="xs">
                      <Text className="text-sm text-typography-500">Дата начала</Text>
                      <Text className="text-base text-typography-900">
                        {formatReportingPeriodStartLabel(toIsoDate(selectedStartDate))}
                      </Text>
                    </VStack>
                    <Feather name="calendar" size={18} color="#2563eb" />
                  </Box>
                </Pressable>

                {isAndroidDatePickerVisible ? (
                  <DateTimePicker
                    value={selectedStartDate}
                    mode="date"
                    display="default"
                    maximumDate={new Date()}
                    onChange={handleDateChange}
                  />
                ) : null}
              </>
            )}

            <Button
              size="lg"
              action="primary"
              onPress={() => {
                void handleStartReportingPeriod();
              }}
              disabled={startReportingPeriodMutation.isPending}
            >
              <ButtonText>
                {startReportingPeriodMutation.isPending
                  ? 'Сохраняем...'
                  : 'Начать отчётный период'}
              </ButtonText>
            </Button>
          </VStack>
        </BottomSheetScrollView>
      </BottomSheetModal>
    </SafeAreaView>
  );
}
