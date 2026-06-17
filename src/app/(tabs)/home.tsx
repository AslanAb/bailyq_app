import Feather from '@expo/vector-icons/Feather';
import {
  BottomSheetBackdrop,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { AppDateTimePicker } from '@/src/components/app-date-time-picker';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Platform, Pressable, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { AppBottomSheetModal, type AppBottomSheetModalRef } from '@/src/components/app-bottom-sheet-modal';
import { AvatarFullscreenModal } from '@/src/components/avatar-fullscreen-modal';
import { ConfirmDialog } from '@/src/components/confirm-dialog';
import { KeyboardAwareScreen } from '@/src/components/keyboard-aware-screen';
import { WebDateInput } from '@/src/components/web-date-input';
import { useHomeDashboardQuery } from '@/src/features/home/home.queries';
import { HomeDailyQuoteSection, HomeDailyQuoteSkeleton } from '@/src/features/home/components/home-daily-quote';
import { HomeSavingsSection } from '@/src/features/home/components/home-savings-section';
import {
  HomeDashboard,
  HomeObligationStatus,
  ObligationStatus,
} from '@/src/features/home/home.types';
import {
  useDeleteActiveReportingPeriodMutation,
  useStartReportingPeriodMutation,
  useUpdateActiveReportingPeriodStartDateMutation,
} from '@/src/features/reporting-period/reporting-period.mutations';
import {
  formatReportingPeriodStartLabel,
  formatReportingPeriodTitleFromDate,
} from '@/src/features/reporting-period/reporting-period.repository';
import { useScreenRefresh } from '@/src/hooks/use-screen-refresh';
import { getAvatarPublicUrl } from '@/src/lib/avatar-url';
import { formatCurrency } from '@/src/lib/formatters';
import { showErrorToast, showSuccessToast } from '@/src/lib/toast';
import { ZhanekoColors } from '@/src/theme/colors';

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
  unpaid: { background: ZhanekoColors.grayOverlay, text: ZhanekoColors.textMutedLight },
  partial: { background: ZhanekoColors.grayOverlayStrong, text: ZhanekoColors.textMutedLight },
  paid: { background: `${ZhanekoColors.income}26`, text: ZhanekoColors.income },
  overpaid: { background: `${ZhanekoColors.expense}26`, text: ZhanekoColors.expense },
};

const OBLIGATION_VISIBLE_COUNT = 3;

type PeriodSheetMode = 'edit' | 'start';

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
    accent === 'success'
      ? ZhanekoColors.income
      : accent === 'error'
        ? ZhanekoColors.expense
        : ZhanekoColors.text;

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

function HomeHeaderSkeleton() {
  return (
    <Box className="rounded-3xl border border-outline-200 bg-background-50 px-5 py-5">
      <Box className="flex-row items-center justify-between">
        <Box className="flex-row items-center">
          <Box className="mr-4 h-14 w-14 rounded-full bg-background-100" />

          <VStack space="xs">
            <Box className="h-4 w-28 rounded-full bg-background-100" />
            <Box className="h-7 w-32 rounded-full bg-background-100" />
          </VStack>
        </Box>

        <Box className="h-10 w-10 rounded-full bg-background-100" />
      </Box>
    </Box>
  );
}

function ActivePeriodSkeleton() {
  return (
    <Box className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-4">
      <Box className="flex-row items-start justify-between">
        <VStack space="xs" className="flex-1 pr-3">
          <Box className="h-4 w-36 rounded-full bg-background-100" />
          <Box className="h-7 w-44 rounded-full bg-background-100" />
          <Box className="h-4 w-24 rounded-full bg-background-100" />
        </VStack>

        <Box className="h-10 w-10 rounded-full bg-background-100" />
      </Box>
    </Box>
  );
}

function MetricCardSkeleton() {
  return (
    <Box className="flex-1 rounded-2xl border border-outline-200 bg-background-50 px-4 py-4">
      <VStack space="sm">
        <Box className="h-4 w-20 rounded-full bg-background-100" />
        <Box className="h-7 w-24 rounded-full bg-background-100" />
        <Box className="h-3 w-16 rounded-full bg-background-100" />
      </VStack>
    </Box>
  );
}

function MainAnalyticsSkeleton() {
  return (
    <Box className="rounded-3xl border border-outline-200 bg-background-50 px-5 py-6">
      <Box className="flex-row justify-between gap-6">
        <VStack space="sm" className="flex-1">
          <Box className="h-4 w-28 rounded-full bg-background-100" />
          <Box className="h-9 w-24 rounded-full bg-background-100" />
        </VStack>

        <VStack space="sm" className="flex-1 items-end">
          <Box className="h-4 w-20 rounded-full bg-background-100" />
          <Box className="h-9 w-24 rounded-full bg-background-100" />
        </VStack>
      </Box>
    </Box>
  );
}

function PeriodMovementSkeleton() {
  return (
    <Box className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-4">
      <VStack space="md">
        <Box className="h-6 w-36 rounded-full bg-background-100" />

        <Box className="flex-row gap-3">
          <MetricCardSkeleton />
          <MetricCardSkeleton />
        </Box>

        <Box className="flex-row gap-3">
          <MetricCardSkeleton />
          <MetricCardSkeleton />
        </Box>

        <Box className="flex-row gap-3">
          <MetricCardSkeleton />
          <MetricCardSkeleton />
        </Box>
      </VStack>
    </Box>
  );
}

function PiggyBankSectionSkeleton() {
  return (
    <Box className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-4">
      <VStack space="md">
        <Box className="flex-row items-center">
          <Box className="mr-3 h-11 w-11 rounded-2xl bg-background-100" />
          <VStack space="xs" className="flex-1">
            <Box className="h-4 w-16 rounded-full bg-background-100" />
            <Box className="h-7 w-28 rounded-full bg-background-100" />
            <Box className="h-3 w-40 rounded-full bg-background-100" />
          </VStack>
        </Box>
        <Box className="flex-row gap-3">
          <Box className="h-10 flex-1 rounded-xl bg-background-100" />
          <Box className="h-10 flex-1 rounded-xl bg-background-100" />
        </Box>
      </VStack>
    </Box>
  );
}

function SavingsGoalCardSkeleton() {
  return (
    <Box className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-4">
      <VStack space="md">
        <Box className="flex-row items-start">
          <Box className="mr-3 h-11 w-11 rounded-2xl bg-background-100" />
          <VStack space="xs" className="flex-1">
            <Box className="h-5 w-32 rounded-full bg-background-100" />
            <Box className="h-4 w-28 rounded-full bg-background-100" />
            <Box className="h-4 w-24 rounded-full bg-background-100" />
            <Box className="mt-1 h-2 rounded-full bg-background-100" />
            <Box className="h-3 w-10 rounded-full bg-background-100" />
          </VStack>
          <Box className="ml-2 h-10 w-10 rounded-full bg-background-100" />
        </Box>
        <Box className="flex-row gap-3">
          <Box className="h-9 flex-1 rounded-xl bg-background-100" />
          <Box className="h-9 flex-1 rounded-xl bg-background-100" />
        </Box>
      </VStack>
    </Box>
  );
}

function SavingsSectionSkeleton() {
  return (
    <VStack space="sm">
      <Box className="flex-row items-center justify-between">
        <Box className="h-6 w-28 rounded-full bg-background-100" />
        <Box className="h-9 w-24 rounded-xl bg-background-100" />
      </Box>
      <SavingsGoalCardSkeleton />
    </VStack>
  );
}

function ObligationAnalyticsRowSkeleton() {
  return (
    <Box className="rounded-2xl border border-outline-200 bg-background-50 px-4 py-4">
      <VStack space="sm">
        <Box className="flex-row items-start justify-between">
          <VStack space="xs" className="flex-1 pr-3">
            <Box className="h-5 w-36 rounded-full bg-background-100" />
            <Box className="h-4 w-20 rounded-full bg-background-100" />
          </VStack>
          <Box className="h-6 w-24 rounded-full bg-background-100" />
        </Box>

        <Box className="h-2 rounded-full bg-background-100" />

        <Box className="flex-row items-center justify-between">
          <Box className="h-4 w-28 rounded-full bg-background-100" />
          <Box className="h-4 w-16 rounded-full bg-background-100" />
        </Box>
      </VStack>
    </Box>
  );
}

function AnalyticsSectionSkeleton() {
  return (
    <VStack space="md">
      <MainAnalyticsSkeleton />

      <Box className="flex-row gap-3">
        <MetricCardSkeleton />
        <MetricCardSkeleton />
      </Box>

      <PiggyBankSectionSkeleton />

      <PeriodMovementSkeleton />

      <SavingsSectionSkeleton />

      <VStack space="md">
        <VStack space="xs">
          <Box className="h-6 w-40 rounded-full bg-background-100" />
          <Box className="h-4 w-32 rounded-full bg-background-100" />
        </VStack>

        <ObligationAnalyticsRowSkeleton />
        <ObligationAnalyticsRowSkeleton />
        <ObligationAnalyticsRowSkeleton />
      </VStack>
    </VStack>
  );
}

function AnalyticsSection({ data }: { data: HomeDashboard }) {
  const [areAllObligationsVisible, setAreAllObligationsVisible] = useState(false);
  const unpaidObligations = data.obligations.filter(
    (item) => item.status === 'unpaid' || item.status === 'partial'
  ).length;
  const piggyBankNetExpenseTotal =
    data.piggyBankDepositsTotal - data.piggyBankWithdrawalsTotal;
  const savingsGoalsNetExpenseTotal =
    data.savingsGoalsDepositsTotal - data.savingsGoalsWithdrawalsTotal;
  const totalExpenses =
    data.ordinaryExpensesTotal +
    data.obligationsPaidTotal +
    piggyBankNetExpenseTotal +
    savingsGoalsNetExpenseTotal;
  const salaryDaysSubtitle = data.daysUntilNextSalary
    ? `${data.daysUntilNextSalary} дн. до ${data.nextSalaryDateLabel ?? `${data.salaryDayOfMonth} числа`}`
    : undefined;
  const visibleObligations = areAllObligationsVisible
    ? data.obligations
    : data.obligations.slice(0, OBLIGATION_VISIBLE_COUNT);
  const hiddenObligationsCount = Math.max(0, data.obligations.length - OBLIGATION_VISIBLE_COUNT);

  return (
    <VStack space="md">
      <Box className="rounded-3xl border border-outline-200 bg-background-50 px-5 py-6">
        <Box className="flex-row justify-between gap-6">
          <VStack space="sm" className="flex-1">
            <Text className="text-sm text-typography-500">Можно сегодня</Text>
            <Heading size="2xl" className="text-typography-900">
              {formatCurrency(data.todaySpendable)}
            </Heading>
          </VStack>

          <VStack space="sm" className="flex-1 items-end">
            <Text className="text-sm text-typography-500">В след. дни</Text>
            <Heading size="2xl" className="text-typography-900">
              {formatCurrency(data.nextDaysSpendable)}
            </Heading>
          </VStack>
        </Box>
      </Box>

      <Box className="flex-row gap-3">
        <MetricCard
          title="Свободные деньги"
          value={formatCurrency(data.freeMoney)}
          subtitle={salaryDaysSubtitle ?? 'После обязательных платежей'}
          accent="success"
        />
        <MetricCard
          title="Баланс"
          value={formatCurrency(data.currentBalance)}
          subtitle={
            data.openingBalance
              ? `Остаток ранее: ${formatCurrency(data.openingBalance)}`
              : data.daysInPeriod
                ? `${data.daysInPeriod} дн. в периоде`
                : undefined
          }
        />
      </Box>

      <HomeSavingsSection data={data} sections={['piggy']} />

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
              title="Общие расходы"
              value={`-${formatCurrency(totalExpenses)}`}
              accent="error"
            />
          </Box>

          <Box className="flex-row gap-3">
            <MetricCard
              title="Обычные расходы"
              value={`-${formatCurrency(data.ordinaryExpensesTotal)}`}
              accent="error"
            />
            <MetricCard
              title="ОП"
              value={formatCurrency(data.obligationsPaidTotal)}
              subtitle={`Осталось ${formatCurrency(data.obligationsRemainingTotal)} из ${formatCurrency(data.obligationsPlannedTotal)}`}
            />
          </Box>

          {piggyBankNetExpenseTotal !== 0 ? (
            <Box className="flex-row gap-3">
              <MetricCard
                title="Копилка"
                value={
                  piggyBankNetExpenseTotal > 0
                    ? `-${formatCurrency(piggyBankNetExpenseTotal)}`
                    : `+${formatCurrency(Math.abs(piggyBankNetExpenseTotal))}`
                }
                subtitle={
                  data.piggyBankDepositsTotal || data.piggyBankWithdrawalsTotal
                    ? `Положено ${formatCurrency(data.piggyBankDepositsTotal)} · снято ${formatCurrency(data.piggyBankWithdrawalsTotal)}`
                    : undefined
                }
              />
              <MetricCard
                title="Всего в копилке"
                value={formatCurrency(data.piggyBankBalance)}
                subtitle="Накопленный остаток"
              />
            </Box>
          ) : null}

          {data.savingsGoalsDepositsTotal || data.savingsGoalsWithdrawalsTotal ? (
            <MetricCard
              title="Накопить на"
              value={
                savingsGoalsNetExpenseTotal > 0
                  ? `-${formatCurrency(savingsGoalsNetExpenseTotal)}`
                  : savingsGoalsNetExpenseTotal < 0
                    ? `+${formatCurrency(Math.abs(savingsGoalsNetExpenseTotal))}`
                    : formatCurrency(0)
              }
              subtitle={`Положено ${formatCurrency(data.savingsGoalsDepositsTotal)} · снято ${formatCurrency(data.savingsGoalsWithdrawalsTotal)}`}
            />
          ) : null}
        </VStack>
      </Box>

      <HomeSavingsSection data={data} sections={['goals']} />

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

          {visibleObligations.map((item) => (
            <ObligationAnalyticsRow key={item.id} item={item} />
          ))}

          {hiddenObligationsCount > 0 ? (
            <Button
              size="md"
              variant="outline"
              action="primary"
              onPress={() => {
                setAreAllObligationsVisible((current) => !current);
              }}
            >
              <ButtonText>
                {areAllObligationsVisible
                  ? 'Свернуть список'
                  : `Показать ещё ${hiddenObligationsCount}`}
              </ButtonText>
            </Button>
          ) : null}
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
  const { data, error, isLoading, isRefetching, dataUpdatedAt, refetch } = useHomeDashboardQuery();
  const startReportingPeriodMutation = useStartReportingPeriodMutation();
  const updateActiveReportingPeriodStartDateMutation =
    useUpdateActiveReportingPeriodStartDateMutation();
  const deleteActiveReportingPeriodMutation = useDeleteActiveReportingPeriodMutation();
  const periodSheetRef = useRef<AppBottomSheetModalRef>(null);
  const periodSheetSnapPoints = useMemo(() => ['72%'], []);
  const [selectedStartDate, setSelectedStartDate] = useState(new Date());
  const [isAndroidDatePickerVisible, setIsAndroidDatePickerVisible] = useState(false);
  const [periodSheetMode, setPeriodSheetMode] = useState<PeriodSheetMode>('start');
  const [isAvatarFullscreenVisible, setIsAvatarFullscreenVisible] = useState(false);
  const [isDeletePeriodConfirmVisible, setIsDeletePeriodConfirmVisible] = useState(false);
  const selectedPeriodTitle = useMemo(
    () => formatReportingPeriodTitleFromDate(selectedStartDate),
    [selectedStartDate]
  );
  const { isRefreshing, onRefresh } = useScreenRefresh(async () => {
    await refetch();
  });

  const avatarUrl = useMemo(
    () => getAvatarPublicUrl(data?.avatarPath, dataUpdatedAt),
    [data?.avatarPath, dataUpdatedAt]
  );

  useEffect(() => {
    if (error) {
      Alert.alert('Ошибка', error.message);
    }
  }, [error]);

  useEffect(() => {
    const periodMutationError =
      startReportingPeriodMutation.error ||
      updateActiveReportingPeriodStartDateMutation.error ||
      deleteActiveReportingPeriodMutation.error;

    if (periodMutationError) {
      showErrorToast({
        text1: 'Ошибка',
        text2: periodMutationError.message,
      });
    }
  }, [
    deleteActiveReportingPeriodMutation.error,
    startReportingPeriodMutation.error,
    updateActiveReportingPeriodStartDateMutation.error,
  ]);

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

  const activePeriod = data?.activeReportingPeriod;
  const isEditingActivePeriod = periodSheetMode === 'edit' && !!activePeriod;

  const openPeriodSheet = useCallback((mode: PeriodSheetMode) => {
    setPeriodSheetMode(mode);

    if (mode === 'edit' && activePeriod?.startDate) {
      setSelectedStartDate(new Date(`${activePeriod.startDate}T00:00:00`));
    } else {
      setSelectedStartDate(new Date());
    }
    setIsAndroidDatePickerVisible(false);
    periodSheetRef.current?.present();
  }, [activePeriod?.startDate]);

  const openActivePeriodEditor = useCallback(() => {
    openPeriodSheet(activePeriod ? 'edit' : 'start');
  }, [activePeriod, openPeriodSheet]);

  const openNewPeriodSheet = useCallback(() => {
    openPeriodSheet('start');
  }, [openPeriodSheet]);

  const switchToNewPeriodMode = useCallback(() => {
    setPeriodSheetMode('start');
    setSelectedStartDate(new Date());
    setIsAndroidDatePickerVisible(false);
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

  const confirmDeleteActivePeriod = useCallback(async () => {
    const reactivatedPeriod = await deleteActiveReportingPeriodMutation.mutateAsync();
    setIsDeletePeriodConfirmVisible(false);
    periodSheetRef.current?.dismiss();

    showSuccessToast({
      text1: 'Готово',
      text2: reactivatedPeriod
        ? `Активным стал период «${reactivatedPeriod.title}». Транзакции обновлены.`
        : 'Текущий отчётный период удалён. Транзакции перепривязаны по датам.',
    });
  }, [deleteActiveReportingPeriodMutation]);

  const handleDeleteActivePeriod = useCallback(() => {
    if (!activePeriod) {
      return;
    }

    if (Platform.OS === 'web') {
      setIsDeletePeriodConfirmVisible(true);
      return;
    }

    Alert.alert(
      'Удалить текущий отчётный период?',
      'Период будет удалён, предыдущий станет активным (если есть), все транзакции перепривяжутся по датам.',
      [
        { style: 'cancel', text: 'Отмена' },
        {
          style: 'destructive',
          text: 'Удалить',
          onPress: () => {
            void confirmDeleteActivePeriod();
          },
        },
      ]
    );
  }, [activePeriod, confirmDeleteActivePeriod]);

  const handleSaveReportingPeriod = useCallback(async () => {
    const startDate = toIsoDate(selectedStartDate);

    if (isEditingActivePeriod) {
      await updateActiveReportingPeriodStartDateMutation.mutateAsync({
        startDate,
      });
      periodSheetRef.current?.dismiss();
      showSuccessToast({
        text1: 'Готово',
        text2: 'Дата начала текущего отчётного периода обновлена.',
      });
      return;
    }

    await startReportingPeriodMutation.mutateAsync({
      startDate,
    });

    periodSheetRef.current?.dismiss();
    showSuccessToast({
      text1: 'Готово',
      text2: 'Новый отчётный период начат.',
    });
  }, [
    isEditingActivePeriod,
    selectedStartDate,
    startReportingPeriodMutation,
    updateActiveReportingPeriodStartDateMutation,
  ]);

  const showAnalyticsSkeleton = !!data?.hasActivePeriod && isRefetching;

  return (
    <>
    <ConfirmDialog
      cancelLabel="Отмена"
      confirmLabel="Удалить период"
      destructive
      isConfirming={deleteActiveReportingPeriodMutation.isPending}
      message="Текущий период будет удалён. Если есть предыдущий — он станет активным. Все транзакции перепривяжутся по датам."
      title="Удалить текущий отчётный период?"
      visible={isDeletePeriodConfirmVisible}
      onCancel={() => setIsDeletePeriodConfirmVisible(false)}
      onConfirm={() => {
        void confirmDeleteActivePeriod();
      }}
    />
    <SafeAreaView className="flex-1 bg-background-0">
      <KeyboardAwareScreen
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
          {isLoading ? (
            <>
              <HomeHeaderSkeleton />
              <HomeDailyQuoteSkeleton />
              <ActivePeriodSkeleton />
              <AnalyticsSectionSkeleton />
            </>
          ) : (
            <>
              <Box className="rounded-3xl border border-outline-200 bg-background-50 px-5 py-5">
                <Box className="flex-row items-center justify-between">
                  <Box className="flex-row items-center">
                    <Pressable
                      onPress={() => {
                        setIsAvatarFullscreenVisible(true);
                      }}
                      accessibilityLabel="Открыть аватар"
                      className="mr-4 h-14 w-14 overflow-hidden rounded-full bg-background-100"
                    >
                      <Box className="h-full w-full items-center justify-center">
                        {avatarUrl ? (
                          <Image
                            source={avatarUrl}
                            contentFit="cover"
                            contentPosition="center"
                            style={{ width: '100%', height: '100%' }}
                          />
                        ) : (
                          <Text className="text-lg font-bold text-typography-900">
                            {data?.avatarLetter ?? 'A'}
                          </Text>
                        )}
                      </Box>
                    </Pressable>

                    <VStack space="xs">
                      <Text className="text-sm text-typography-500">Добро пожаловать</Text>
                      <Heading size="lg" className="text-typography-900">
                        {data?.nickname ?? 'Пользователь'}
                      </Heading>
                    </VStack>
                  </Box>

                  <Pressable
                    onPress={() => router.push('../profile')}
                    className="h-10 w-10 items-center justify-center rounded-full bg-background-100"
                  >
                    <Feather name="settings" size={20} color={ZhanekoColors.icon} />
                  </Pressable>
                </Box>
              </Box>

              <HomeDailyQuoteSection />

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
                        Период ещё не начат. Внесите доходы и расходы, затем укажите дату зарплаты
                        — аналитика появится автоматически.
                      </Text>
                    )}
                  </VStack>

                  <Pressable
                    onPress={openActivePeriodEditor}
                    className="h-10 w-10 items-center justify-center rounded-full bg-background-100"
                    accessibilityLabel="Настройки отчётного периода"
                  >
                    <Feather name="calendar" size={18} color={ZhanekoColors.icon} />
                  </Pressable>
                </Box>
              </Box>

              {showAnalyticsSkeleton ? (
                <AnalyticsSectionSkeleton />
              ) : data?.hasActivePeriod ? (
                <AnalyticsSection data={data} />
              ) : (
                <Box className="rounded-2xl border border-dashed border-outline-300 bg-background-50 px-5 py-5">
                  <VStack space="md">
                    <Text className="text-sm text-typography-500">
                      Аналитика считается в рамках активного отчётного периода. Начните период с
                      даты получения зарплаты — и здесь появятся баланс, дневной лимит и прогресс
                      по обязательным платежам.
                    </Text>
                    <Button size="md" action="primary" onPress={openNewPeriodSheet}>
                      <ButtonText>Начать отчётный период</ButtonText>
                    </Button>
                  </VStack>
                </Box>
              )}
            </>
          )}
        </VStack>
      </KeyboardAwareScreen>

      <AppBottomSheetModal
        ref={periodSheetRef}
        snapPoints={periodSheetSnapPoints}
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
                {isEditingActivePeriod ? 'Изменить дату отчётного периода' : 'Начать отчётный период'}
              </Heading>
              <Pressable
                onPress={() => periodSheetRef.current?.dismiss()}
                className="h-10 w-10 items-center justify-center rounded-full bg-background-50"
              >
                <Feather name="x" size={18} color={ZhanekoColors.icon} />
              </Pressable>
            </Box>

            <Text className="text-sm text-typography-500">
              {isEditingActivePeriod
                ? 'Если дата начала текущего периода была указана неверно, исправьте её здесь. Приложение безопасно сдвинет границу между текущим и предыдущим периодом и перепривяжет транзакции по датам.'
                : 'Выберите дату, когда пришла зарплата или другой основной доход. Это откроет новый отчётный период и автоматически закроет предыдущий. Все доходы и расходы с этой даты будут отнесены к новому периоду — даже если раньше были привязаны к другому.'}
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
              <Box className="rounded-2xl border border-outline-200 bg-background-50 px-2 py-2">
                <AppDateTimePicker
                  value={selectedStartDate}
                  mode="date"
                  display="spinner"
                  maximumDate={new Date()}
                  onChange={handleDateChange}
                  locale="ru-RU"
                />
              </Box>
            ) : Platform.OS === 'web' ? (
              <WebDateInput
                value={selectedStartDate}
                maximumDate={new Date()}
                onChange={setSelectedStartDate}
              />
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
                    <Feather name="calendar" size={18} color={ZhanekoColors.icon} />
                  </Box>
                </Pressable>

                {isAndroidDatePickerVisible ? (
                  <AppDateTimePicker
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
                void handleSaveReportingPeriod();
              }}
              disabled={
                startReportingPeriodMutation.isPending ||
                updateActiveReportingPeriodStartDateMutation.isPending
              }
            >
              <ButtonText>
                {startReportingPeriodMutation.isPending ||
                  updateActiveReportingPeriodStartDateMutation.isPending
                  ? 'Сохраняем...'
                  : isEditingActivePeriod
                    ? 'Сохранить дату периода'
                    : 'Начать отчётный период'}
              </ButtonText>
            </Button>

            {isEditingActivePeriod ? (
              <>
                <Button size="lg" variant="outline" action="primary" onPress={switchToNewPeriodMode}>
                  <ButtonText>Начать новый отчётный период</ButtonText>
                </Button>
                <Button
                  size="lg"
                  variant="outline"
                  action="negative"
                  onPress={handleDeleteActivePeriod}
                  disabled={
                    deleteActiveReportingPeriodMutation.isPending ||
                    startReportingPeriodMutation.isPending ||
                    updateActiveReportingPeriodStartDateMutation.isPending
                  }
                >
                  <ButtonText>
                    {deleteActiveReportingPeriodMutation.isPending
                      ? 'Удаляем...'
                      : 'Удалить текущий период'}
                  </ButtonText>
                </Button>
              </>
            ) : null}
          </VStack>
        </BottomSheetScrollView>
      </AppBottomSheetModal>

      <AvatarFullscreenModal
        avatarLetter={data?.avatarLetter ?? 'A'}
        avatarUrl={avatarUrl}
        isVisible={isAvatarFullscreenVisible}
        onClose={() => {
          setIsAvatarFullscreenVisible(false);
        }}
      />
    </SafeAreaView>
    </>
  );
}
