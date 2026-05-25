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
import {
  HomeDashboard,
  HomeObligationStatus,
  ObligationStatus,
} from '@/src/features/home/home.types';
import { useHomeDashboardQuery } from '@/src/features/home/home.queries';
import {
  formatReportingPeriodStartLabel,
  formatReportingPeriodTitleFromDate,
} from '@/src/features/reporting-period/reporting-period.repository';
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

const OBLIGATION_STATUS_LABELS: Record<ObligationStatus, string> = {
  unpaid: 'Не оплачен',
  partial: 'Частично',
  paid: 'Оплачен',
  overpaid: 'Переплата',
};

const OBLIGATION_STATUS_COLORS: Record<ObligationStatus, { background: string; text: string }> = {
  unpaid: { background: '#fef3c7', text: '#92400e' },
  partial: { background: '#dbeafe', text: '#1d4ed8' },
  paid: { background: '#dcfce7', text: '#166534' },
  overpaid: { background: '#fee2e2', text: '#b91c1c' },
};

function MetricCard({
  accent,
  subtitle,
  title,
  value,
}: {
  accent?: 'success' | 'error' | 'primary';
  subtitle?: string;
  title: string;
  value: string;
}) {
  const valueColor =
    accent === 'success' ? '#16a34a' : accent === 'error' ? '#dc2626' : '#111827';

  return (
    <Box className="flex-1 rounded-2xl border border-outline-200 bg-background-50 px-4 py-4">
      <VStack space="xs">
        <Text className="text-sm text-typography-500">{title}</Text>
        <Text className="text-lg font-semibold" style={{ color: valueColor }}>
          {value}
        </Text>
        {subtitle ? <Text className="text-xs text-typography-500">{subtitle}</Text> : null}
      </VStack>
    </Box>
  );
}

function ObligationStatusBadge({ status }: { status: ObligationStatus }) {
  const colors = OBLIGATION_STATUS_COLORS[status];

  return (
    <Box className="rounded-full px-2 py-1" style={{ backgroundColor: colors.background }}>
      <Text className="text-xs" style={{ color: colors.text }}>
        {OBLIGATION_STATUS_LABELS[status]}
      </Text>
    </Box>
  );
}

function ObligationAnalyticsRow({ item }: { item: HomeObligationStatus }) {
  const progress =
    item.plannedAmount > 0 ? Math.min(item.paidAmount / item.plannedAmount, 1) : 0;

  return (
    <Box className="rounded-2xl border border-outline-200 bg-background-50 px-4 py-4">
      <VStack space="sm">
        <Box className="flex-row items-start justify-between">
          <VStack space="xs" className="flex-1 pr-3">
            <Text className="text-base font-medium text-typography-900">{item.name}</Text>
            <Text className="text-sm text-typography-500">{item.typeName}</Text>
          </VStack>
          <ObligationStatusBadge status={item.status} />
        </Box>

        <Box className="h-2 overflow-hidden rounded-full bg-background-100">
          <Box
            className="h-full rounded-full bg-primary-500"
            style={{ width: `${progress * 100}%` }}
          />
        </Box>

        <Box className="flex-row items-center justify-between">
          <Text className="text-sm text-typography-500">
            Оплачено: {formatCurrency(item.paidAmount)}
          </Text>
          <Text className="text-sm text-typography-500">
            План: {formatCurrency(item.plannedAmount)}
          </Text>
        </Box>
      </VStack>
    </Box>
  );
}

function AnalyticsSection({ data }: { data: HomeDashboard }) {
  const unpaidObligations = data.obligations.filter(
    (item) => item.status === 'unpaid' || item.status === 'partial'
  ).length;

  return (
    <VStack space="md">
      <Box className="rounded-3xl bg-primary-500 px-5 py-6">
        <VStack space="sm">
          <Text className="text-sm text-primary-100">Можно сегодня</Text>
          <Heading size="3xl" className="text-typography-0">
            {formatCurrency(data.todaySpendable)}
          </Heading>
          <Text className="text-sm text-primary-100">
            Свободно {formatCurrency(data.freeMoney)} до зарплаты
            {data.daysUntilNextSalary
              ? ` · ${data.daysUntilNextSalary} дн. до 10 числа следующего месяца`
              : ''}
          </Text>
        </VStack>
      </Box>

      <Box className="flex-row gap-3">
        <MetricCard
          title="Баланс периода"
          value={formatCurrency(data.currentBalance)}
          subtitle={data.daysInPeriod ? `${data.daysInPeriod} дн. в периоде` : undefined}
        />
        <MetricCard
          title="Свободные деньги"
          value={formatCurrency(data.freeMoney)}
          subtitle="После обязательных платежей"
          accent="success"
        />
      </Box>

      <Box className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-4">
        <VStack space="md">
          <Heading size="md" className="text-typography-900">
            Движение за период
          </Heading>

          <Box className="flex-row gap-3">
            <MetricCard
              title="Доходы"
              value={`+${formatCurrency(data.incomeTotal)}`}
              accent="success"
            />
            <MetricCard
              title="Обычные расходы"
              value={`-${formatCurrency(data.ordinaryExpensesTotal)}`}
              accent="error"
            />
          </Box>

          <Box className="flex-row gap-3">
            <MetricCard
              title="ОП оплачено"
              value={formatCurrency(data.obligationsPaidTotal)}
            />
            <MetricCard
              title="ОП осталось"
              value={formatCurrency(data.obligationsRemainingTotal)}
              subtitle={`из ${formatCurrency(data.obligationsPlannedTotal)}`}
            />
          </Box>
        </VStack>
      </Box>

      {data.obligations.length ? (
        <VStack space="md">
          <Box className="flex-row items-end justify-between">
            <VStack space="xs">
              <Heading size="md" className="text-typography-900">
                Обязательные платежи
              </Heading>
              <Text className="text-sm text-typography-500">
                {unpaidObligations
                  ? `Осталось закрыть: ${unpaidObligations}`
                  : 'Все обязательные платежи закрыты'}
              </Text>
            </VStack>
          </Box>

          {data.obligations.map((item) => (
            <ObligationAnalyticsRow key={item.id} item={item} />
          ))}
        </VStack>
      ) : (
        <Box className="rounded-2xl border border-dashed border-outline-300 bg-background-50 px-5 py-5">
          <Text className="text-sm text-typography-500">
            Задайте суммы обязательных платежей на текущий период на странице «Расходы», чтобы
            видеть прогресс оплат.
          </Text>
        </Box>
      )}
    </VStack>
  );
}

export default function HomeScreen() {
  const { data, error, isLoading, isRefetching, dataUpdatedAt } = useHomeDashboardQuery();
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
    return `${publicUrl}?t=${dataUpdatedAt}`;
  }, [data?.avatarPath, dataUpdatedAt]);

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
                <Box className="mr-4 h-14 w-14 items-center justify-center overflow-hidden rounded-full bg-background-0">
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

              <Pressable
                onPress={() => router.push('../profile')}
                className="h-10 w-10 items-center justify-center rounded-full bg-background-0/20"
              >
                <Feather name="settings" size={20} color="#ffffff" />
              </Pressable>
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
                    Период ещё не начат. Внесите доходы и расходы, затем укажите дату зарплаты —
                    аналитика появится автоматически.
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

          {isLoading ? (
            <Box className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-5">
              <Text className="text-sm text-typography-500">Загружаем аналитику...</Text>
            </Box>
          ) : isRefetching ? (
            <Box className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-5">
              <Text className="text-sm text-typography-500">Обновляем данные...</Text>
            </Box>
          ) : data?.hasActivePeriod ? (
            <AnalyticsSection data={data} />
          ) : (
            <Box className="rounded-2xl border border-dashed border-outline-300 bg-background-50 px-5 py-5">
              <VStack space="md">
                <Text className="text-sm text-typography-500">
                  Аналитика считается в рамках активного отчётного периода. Начните период с даты
                  получения зарплаты — и здесь появятся баланс, дневной лимит и прогресс по
                  обязательным платежам.
                </Text>
                <Button size="md" action="primary" onPress={openPeriodSheet}>
                  <ButtonText>Начать отчётный период</ButtonText>
                </Button>
              </VStack>
            </Box>
          )}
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
