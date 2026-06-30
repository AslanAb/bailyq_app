import Feather from '@expo/vector-icons/Feather';
import {
  BottomSheetBackdrop,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { yupResolver } from '@hookform/resolvers/yup';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Alert, Platform, Pressable } from 'react-native';
import * as yup from 'yup';

import { AppBottomSheetModal, type AppBottomSheetModalRef } from '@/src/components/app-bottom-sheet-modal';
import { ConfirmDialog } from '@/src/components/confirm-dialog';
import { FormInputField } from '@/src/components/form-input-field';
import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { Input, InputField } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import {
  useAdjustSavingsGoalAmountMutation,
  useArchiveSavingsGoalMutation,
  useCreatePiggyBankMovementMutation,
  useCreateSavingsGoalMutation,
  useUpdateSavingsGoalMutation,
} from '@/src/features/expenses/expenses.mutations';
import { SavingsGoal } from '@/src/features/expenses/expenses.types';
import {
  formatAmountInputValue,
  parseAmountInput,
  sanitizeAmountInput,
} from '@/src/features/expenses/obligation-planning';
import { HomeDashboard } from '@/src/features/home/home.types';
import { PIGGY_BANK_COLOR } from '@/src/features/analytics/analytics.utils';
import { formatCurrency } from '@/src/lib/formatters';
import { showErrorToast, showSuccessToast } from '@/src/lib/toast';
import { ZhanekoColors } from '@/src/theme/colors';
import { SCREEN_HORIZONTAL_PADDING } from '@/src/theme/layout';

const savingsGoalSchema = yup
  .object({
    name: yup.string().trim().required('Введите название цели.'),
    targetAmount: yup.string().trim().required('Укажите целевую сумму.'),
  })
  .required();

type SavingsGoalFormValues = yup.InferType<typeof savingsGoalSchema>;

function getSavingsGoalProgress(goal: SavingsGoal) {
  if (goal.targetAmount <= 0) {
    return 0;
  }

  return Math.min(100, Math.round((goal.savedAmount / goal.targetAmount) * 100));
}

export function HomeSavingsSection({
  data,
  sections = ['piggy', 'goals'],
}: {
  data: HomeDashboard;
  sections?: Array<'piggy' | 'goals'>;
}) {
  const piggyBankSheetRef = useRef<AppBottomSheetModalRef>(null);
  const savingsGoalSheetRef = useRef<AppBottomSheetModalRef>(null);
  const savingsGoalAmountSheetRef = useRef<AppBottomSheetModalRef>(null);

  const editingSavingsGoalRef = useRef<SavingsGoal | null>(null);
  const adjustingSavingsGoalRef = useRef<SavingsGoal | null>(null);

  const [piggyBankMovementType, setPiggyBankMovementType] = useState<'deposit' | 'withdrawal'>(
    'deposit'
  );
  const [piggyBankAmountDraft, setPiggyBankAmountDraft] = useState('');
  const [savingsGoalAmountDraft, setSavingsGoalAmountDraft] = useState('');
  const [savingsGoalAdjustmentType, setSavingsGoalAdjustmentType] = useState<
    'deposit' | 'withdrawal'
  >('deposit');
  const [isArchiveSavingsGoalConfirmVisible, setIsArchiveSavingsGoalConfirmVisible] =
    useState(false);

  const createPiggyBankMovementMutation = useCreatePiggyBankMovementMutation();
  const createSavingsGoalMutation = useCreateSavingsGoalMutation();
  const updateSavingsGoalMutation = useUpdateSavingsGoalMutation();
  const adjustSavingsGoalAmountMutation = useAdjustSavingsGoalAmountMutation();
  const archiveSavingsGoalMutation = useArchiveSavingsGoalMutation();

  const {
    control: savingsGoalControl,
    handleSubmit: handleSavingsGoalSubmit,
    reset: resetSavingsGoalForm,
  } = useForm<SavingsGoalFormValues>({
    defaultValues: {
      name: '',
      targetAmount: '',
    },
    resolver: yupResolver(savingsGoalSchema),
  });

  const piggyBankSheetSnapPoints = useMemo(() => ['52%'], []);
  const savingsGoalSheetSnapPoints = useMemo(() => ['58%'], []);
  const savingsGoalAmountSheetSnapPoints = useMemo(() => ['48%'], []);

  const activePeriodId = data.activeReportingPeriod?.id ?? null;
  const showPiggy = sections.includes('piggy');
  const showGoals = sections.includes('goals');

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

  const resetPiggyBankForm = useCallback(() => {
    setPiggyBankAmountDraft('');
    setPiggyBankMovementType('deposit');
  }, []);

  const resetSavingsGoalAmountForm = useCallback(() => {
    setSavingsGoalAmountDraft('');
    setSavingsGoalAdjustmentType('deposit');
    adjustingSavingsGoalRef.current = null;
  }, []);

  const openPiggyBankSheet = useCallback((movementType: 'deposit' | 'withdrawal') => {
    setPiggyBankMovementType(movementType);
    setPiggyBankAmountDraft('');
    piggyBankSheetRef.current?.present();
  }, []);

  const openCreateSavingsGoalSheet = useCallback(() => {
    editingSavingsGoalRef.current = null;
    resetSavingsGoalForm({
      name: '',
      targetAmount: '',
    });
    savingsGoalSheetRef.current?.present();
  }, [resetSavingsGoalForm]);

  const openEditSavingsGoalSheet = useCallback(
    (goal: SavingsGoal) => {
      editingSavingsGoalRef.current = goal;
      resetSavingsGoalForm({
        name: goal.name,
        targetAmount: formatAmountInputValue(goal.targetAmount),
      });
      savingsGoalSheetRef.current?.present();
    },
    [resetSavingsGoalForm]
  );

  const openSavingsGoalAmountSheet = useCallback(
    (goal: SavingsGoal, adjustmentType: 'deposit' | 'withdrawal') => {
      adjustingSavingsGoalRef.current = goal;
      setSavingsGoalAdjustmentType(adjustmentType);
      setSavingsGoalAmountDraft('');
      savingsGoalAmountSheetRef.current?.present();
    },
    []
  );

  const handlePiggyBankMovement = useCallback(async () => {
    if (!activePeriodId) {
      return;
    }

    const amount = parseAmountInput(piggyBankAmountDraft);

    if (amount === null || amount <= 0) {
      showErrorToast({
        text1: 'Ошибка',
        text2: 'Укажите корректную сумму.',
      });
      return;
    }

    try {
      await createPiggyBankMovementMutation.mutateAsync({
        periodId: activePeriodId,
        amount,
        movementType: piggyBankMovementType,
      });

      piggyBankSheetRef.current?.dismiss();
      showSuccessToast({
        text1: 'Готово',
        text2:
          piggyBankMovementType === 'deposit'
            ? 'Деньги положены в копилку.'
            : 'Деньги сняты из копилки.',
      });
    } catch (mutationError) {
      showErrorToast({
        text1: 'Ошибка',
        text2: mutationError instanceof Error ? mutationError.message : 'Не удалось выполнить операцию.',
      });
    }
  }, [
    activePeriodId,
    createPiggyBankMovementMutation,
    piggyBankAmountDraft,
    piggyBankMovementType,
  ]);

  const handleCreateOrUpdateSavingsGoal = handleSavingsGoalSubmit(async (values) => {
    const targetAmount = parseAmountInput(values.targetAmount);

    if (targetAmount === null || targetAmount <= 0) {
      showErrorToast({
        text1: 'Ошибка',
        text2: 'Целевая сумма должна быть больше нуля.',
      });
      return;
    }

    try {
      if (editingSavingsGoalRef.current) {
        await updateSavingsGoalMutation.mutateAsync({
          id: editingSavingsGoalRef.current.id,
          name: values.name,
          targetAmount,
        });
      } else {
        await createSavingsGoalMutation.mutateAsync({
          name: values.name,
          targetAmount,
        });
      }

      savingsGoalSheetRef.current?.dismiss();
      showSuccessToast({
        text1: 'Готово',
        text2: editingSavingsGoalRef.current ? 'Цель обновлена.' : 'Новая цель добавлена.',
      });
    } catch (mutationError) {
      showErrorToast({
        text1: 'Ошибка',
        text2: mutationError instanceof Error ? mutationError.message : 'Не удалось сохранить цель.',
      });
    }
  });

  const handleAdjustSavingsGoalAmount = useCallback(async () => {
    const goal = adjustingSavingsGoalRef.current;

    if (!goal) {
      return;
    }

    if (!activePeriodId) {
      showErrorToast({
        text1: 'Ошибка',
        text2: 'Не удалось определить отчётный период. Обновите экран и попробуйте снова.',
      });
      return;
    }

    const amount = parseAmountInput(savingsGoalAmountDraft);

    if (amount === null || amount <= 0) {
      showErrorToast({
        text1: 'Ошибка',
        text2: 'Укажите корректную сумму.',
      });
      return;
    }

    try {
      await adjustSavingsGoalAmountMutation.mutateAsync({
        id: goal.id,
        amount,
        adjustmentType: savingsGoalAdjustmentType,
        periodId: activePeriodId,
      });

      savingsGoalAmountSheetRef.current?.dismiss();
      showSuccessToast({
        text1: 'Готово',
        text2:
          savingsGoalAdjustmentType === 'deposit'
            ? 'Сумма добавлена к цели.'
            : 'Сумма снята с цели.',
      });
    } catch (mutationError) {
      showErrorToast({
        text1: 'Ошибка',
        text2: mutationError instanceof Error ? mutationError.message : 'Не удалось изменить сумму.',
      });
    }
  }, [
    activePeriodId,
    adjustSavingsGoalAmountMutation,
    savingsGoalAdjustmentType,
    savingsGoalAmountDraft,
  ]);

  const confirmArchiveSavingsGoal = useCallback(async () => {
    if (!editingSavingsGoalRef.current) {
      return;
    }

    await archiveSavingsGoalMutation.mutateAsync(editingSavingsGoalRef.current.id);
    setIsArchiveSavingsGoalConfirmVisible(false);
    savingsGoalSheetRef.current?.dismiss();
    showSuccessToast({
      text1: 'Готово',
      text2: 'Цель накопления удалена.',
    });
  }, [archiveSavingsGoalMutation]);

  const handleArchiveSavingsGoal = useCallback(() => {
    if (!editingSavingsGoalRef.current) {
      return;
    }

    if (Platform.OS === 'web') {
      setIsArchiveSavingsGoalConfirmVisible(true);
      return;
    }

    Alert.alert('Удалить цель накопления?', 'Она станет неактивной.', [
      { style: 'cancel', text: 'Отмена' },
      {
        style: 'destructive',
        text: 'Удалить',
        onPress: () => {
          void confirmArchiveSavingsGoal();
        },
      },
    ]);
  }, [confirmArchiveSavingsGoal]);

  const isPiggyBankSubmitting = createPiggyBankMovementMutation.isPending;
  const isSavingsGoalSubmitting =
    createSavingsGoalMutation.isPending || updateSavingsGoalMutation.isPending;
  const isSavingsGoalAmountSubmitting = adjustSavingsGoalAmountMutation.isPending;

  return (
    <>
      <ConfirmDialog
        cancelLabel="Отмена"
        confirmLabel="Удалить"
        destructive
        isConfirming={archiveSavingsGoalMutation.isPending}
        message="Она станет неактивной."
        title="Удалить цель накопления?"
        visible={isArchiveSavingsGoalConfirmVisible}
        onCancel={() => setIsArchiveSavingsGoalConfirmVisible(false)}
        onConfirm={() => {
          void confirmArchiveSavingsGoal();
        }}
      />
      {showPiggy || showGoals ? (
        <VStack space="md">
          {showPiggy ? (
            <Box className="rounded-2xl border border-outline-200 bg-card px-5 py-4">
          <VStack space="md">
            <Box className="flex-row items-center">
              <Box className="mr-3 h-11 w-11 items-center justify-center rounded-2xl bg-warning-100">
                <Feather name="archive" size={18} color={PIGGY_BANK_COLOR} />
              </Box>
              <VStack space="xs" className="flex-1">
                <Text className="text-sm text-typography-500">Копилка</Text>
                <Heading size="lg" className="text-typography-900">
                  {formatCurrency(data.piggyBankBalance)}
                </Heading>
                {data.piggyBankDepositsTotal || data.piggyBankWithdrawalsTotal ? (
                  <Text className="text-xs text-typography-500">
                    В этом периоде: +{formatCurrency(data.piggyBankDepositsTotal)} · -
                    {formatCurrency(data.piggyBankWithdrawalsTotal)}
                  </Text>
                ) : (
                  <Text className="text-xs text-typography-500">
                    Откладывает деньги от свободных, не меняя баланс.
                  </Text>
                )}
              </VStack>
            </Box>

            <Box className="flex-row gap-3">
              <Button
                size="md"
                action="secondary"
                className="flex-1 border-0"
                style={{ backgroundColor: ZhanekoColors.grayOverlay }}
                onPress={() => openPiggyBankSheet('deposit')}
              >
                <ButtonText>Положить</ButtonText>
              </Button>
              <Button
                size="md"
                action="secondary"
                className="flex-1 border-0"
                style={{ backgroundColor: ZhanekoColors.grayOverlay }}
                onPress={() => openPiggyBankSheet('withdrawal')}
              >
                <ButtonText>Снять</ButtonText>
              </Button>
            </Box>
          </VStack>
        </Box>
          ) : null}

          {showGoals ? (
        <VStack space="sm">
          <Box className="flex-row items-center justify-between">
            <Heading size="md" className="text-typography-900">
              Накопить на
            </Heading>
            <Button
              size="sm"
              action="secondary"
              className="border-0"
              style={{ backgroundColor: ZhanekoColors.grayOverlay }}
              onPress={openCreateSavingsGoalSheet}
            >
              <ButtonText>Новая цель</ButtonText>
            </Button>
          </Box>

          {data.savingsGoals.length ? (
            data.savingsGoals.map((goal) => {
              const progress = getSavingsGoalProgress(goal);
              const isCompleted = goal.savedAmount >= goal.targetAmount;

              return (
                <Box
                  key={goal.id}
                  className="rounded-2xl border border-outline-200 bg-card px-5 py-4"
                >
                  <VStack space="md">
                    <Box className="flex-row items-start">
                      <Box className="mr-3 h-11 w-11 items-center justify-center rounded-2xl bg-primary-100">
                        <Feather name="target" size={18} color={ZhanekoColors.icon} />
                      </Box>
                      <VStack space="xs" className="flex-1">
                        <Text className="text-base font-medium text-typography-900">
                          {goal.name}
                        </Text>
                        <Text className="text-sm text-typography-500">
                          Цель: {formatCurrency(goal.targetAmount)}
                        </Text>
                        <Text className="text-sm font-medium text-primary-700">
                          Накоплено: {formatCurrency(goal.savedAmount)}
                        </Text>
                        <Text className="text-sm text-typography-500">
                          {isCompleted
                            ? 'Цель достигнута'
                            : `Осталось: ${formatCurrency(goal.remainingAmount)}`}
                        </Text>
                        <Box className="mt-1 h-2 overflow-hidden rounded-full bg-background-100">
                          <Box
                            className="h-full rounded-full bg-primary-500"
                            style={{ width: `${progress}%` }}
                          />
                        </Box>
                        <Text className="text-xs text-typography-500">{progress}%</Text>
                      </VStack>
                      <Pressable
                        onPress={() => openEditSavingsGoalSheet(goal)}
                        className="ml-2 h-10 w-10 items-center justify-center rounded-full bg-background-100"
                        accessibilityLabel="Редактировать цель"
                      >
                        <Feather name="edit-2" size={18} color={ZhanekoColors.icon} />
                      </Pressable>
                    </Box>

                    <Box className="flex-row gap-3">
                      <Button
                        size="sm"
                        action="primary"
                        className="flex-1"
                        disabled={isCompleted}
                        onPress={() => openSavingsGoalAmountSheet(goal, 'deposit')}
                      >
                        <ButtonText>Добавить</ButtonText>
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        action="secondary"
                        className="flex-1"
                        disabled={goal.savedAmount <= 0}
                        onPress={() => openSavingsGoalAmountSheet(goal, 'withdrawal')}
                      >
                        <ButtonText>Снять</ButtonText>
                      </Button>
                    </Box>
                  </VStack>
                </Box>
              );
            })
          ) : (
            <Box className="rounded-2xl border border-dashed border-outline-300 bg-card px-5 py-5">
              <Text className="text-sm text-typography-500">
                Целей пока нет. Создайте первую, например «Отпуск», и добавляйте суммы по мере
                накопления.
              </Text>
            </Box>
          )}
        </VStack>
          ) : null}
        </VStack>
      ) : null}

      {showPiggy ? (
      <AppBottomSheetModal
        ref={piggyBankSheetRef}
        snapPoints={piggyBankSheetSnapPoints}
        onDismiss={resetPiggyBankForm}
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={{ backgroundColor: ZhanekoColors.textMuted }}
        backgroundStyle={{ backgroundColor: ZhanekoColors.bottomSheetBg }}
      >
        <BottomSheetScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: SCREEN_HORIZONTAL_PADDING,
            paddingTop: 8,
            paddingBottom: 32,
          }}
        >
          <VStack space="lg">
            <Box className="flex-row items-center justify-between">
              <Heading size="lg" className="text-typography-900">
                {piggyBankMovementType === 'deposit' ? 'Положить в копилку' : 'Снять из копилки'}
              </Heading>
              <Pressable
                onPress={() => piggyBankSheetRef.current?.dismiss()}
                className="h-10 w-10 items-center justify-center rounded-full bg-card"
              >
                <Feather name="x" size={18} color={ZhanekoColors.icon} />
              </Pressable>
            </Box>

            <Box className="rounded-2xl border border-outline-200 bg-card px-4 py-4">
              <Text className="text-sm text-typography-500">Сейчас в копилке</Text>
              <Heading size="lg" className="text-typography-900">
                {formatCurrency(data.piggyBankBalance)}
              </Heading>
            </Box>

            <VStack space="xs">
              <Text className="text-sm font-medium text-typography-900">Сумма</Text>
              <Input size="lg" variant="outline">
                <InputField
                  value={piggyBankAmountDraft}
                  onChangeText={(value) => setPiggyBankAmountDraft(sanitizeAmountInput(value))}
                  placeholder="0"
                  keyboardType="numeric"
                  returnKeyType="done"
                />
              </Input>
            </VStack>

            <Button
              size="lg"
              action="primary"
              onPress={() => {
                void handlePiggyBankMovement();
              }}
              disabled={isPiggyBankSubmitting || !activePeriodId}
            >
              <ButtonText>
                {isPiggyBankSubmitting
                  ? 'Сохраняем...'
                  : piggyBankMovementType === 'deposit'
                    ? 'Положить'
                    : 'Снять'}
              </ButtonText>
            </Button>
          </VStack>
        </BottomSheetScrollView>
      </AppBottomSheetModal>
      ) : null}

      {showGoals ? (
      <>
      <AppBottomSheetModal
        ref={savingsGoalSheetRef}
        snapPoints={savingsGoalSheetSnapPoints}
        onDismiss={() => {
          editingSavingsGoalRef.current = null;
          resetSavingsGoalForm({ name: '', targetAmount: '' });
        }}
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={{ backgroundColor: ZhanekoColors.textMuted }}
        backgroundStyle={{ backgroundColor: ZhanekoColors.bottomSheetBg }}
      >
        <BottomSheetScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: SCREEN_HORIZONTAL_PADDING,
            paddingTop: 8,
            paddingBottom: 32,
          }}
        >
          <VStack space="lg">
            <Box className="flex-row items-center justify-between">
              <Heading size="lg" className="text-typography-900">
                {editingSavingsGoalRef.current ? 'Редактировать цель' : 'Новая цель'}
              </Heading>
              <Pressable
                onPress={() => savingsGoalSheetRef.current?.dismiss()}
                className="h-10 w-10 items-center justify-center rounded-full bg-card"
              >
                <Feather name="x" size={18} color={ZhanekoColors.icon} />
              </Pressable>
            </Box>

            <FormInputField
              control={savingsGoalControl}
              name="name"
              label="Название цели"
              helperText="Например: Отпуск."
              inputProps={{
                placeholder: 'Введите название',
                returnKeyType: 'next',
              }}
            />

            <FormInputField
              control={savingsGoalControl}
              name="targetAmount"
              label="Целевая сумма"
              helperText={
                editingSavingsGoalRef.current
                  ? 'Нельзя указать меньше уже накопленной суммы.'
                  : 'Сначала создайте цель, потом добавляйте суммы кнопками «Добавить» и «Снять».'
              }
              transformValue={sanitizeAmountInput}
              inputProps={{
                placeholder: '100 000',
                keyboardType: 'numeric',
                returnKeyType: 'done',
              }}
            />

            <Button
              size="lg"
              action="primary"
              onPress={() => {
                void handleCreateOrUpdateSavingsGoal();
              }}
              disabled={isSavingsGoalSubmitting}
            >
              <ButtonText>
                {isSavingsGoalSubmitting
                  ? 'Сохраняем...'
                  : editingSavingsGoalRef.current
                    ? 'Сохранить'
                    : 'Создать цель'}
              </ButtonText>
            </Button>

            {editingSavingsGoalRef.current ? (
              <Button
                size="lg"
                variant="outline"
                action="secondary"
                onPress={handleArchiveSavingsGoal}
                disabled={archiveSavingsGoalMutation.isPending}
              >
                <ButtonText>Удалить цель</ButtonText>
              </Button>
            ) : null}
          </VStack>
        </BottomSheetScrollView>
      </AppBottomSheetModal>

      <AppBottomSheetModal
        ref={savingsGoalAmountSheetRef}
        snapPoints={savingsGoalAmountSheetSnapPoints}
        onDismiss={resetSavingsGoalAmountForm}
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={{ backgroundColor: ZhanekoColors.textMuted }}
        backgroundStyle={{ backgroundColor: ZhanekoColors.bottomSheetBg }}
      >
        <BottomSheetScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: SCREEN_HORIZONTAL_PADDING,
            paddingTop: 8,
            paddingBottom: 32,
          }}
        >
          <VStack space="lg">
            <Box className="flex-row items-center justify-between">
              <Heading size="lg" className="text-typography-900">
                {savingsGoalAdjustmentType === 'deposit' ? 'Добавить к цели' : 'Снять с цели'}
              </Heading>
              <Pressable
                onPress={() => savingsGoalAmountSheetRef.current?.dismiss()}
                className="h-10 w-10 items-center justify-center rounded-full bg-card"
              >
                <Feather name="x" size={18} color={ZhanekoColors.icon} />
              </Pressable>
            </Box>

            {adjustingSavingsGoalRef.current ? (
              <Box className="rounded-2xl border border-outline-200 bg-card px-4 py-4">
                <Text className="text-sm text-typography-500">
                  {adjustingSavingsGoalRef.current.name}
                </Text>
                <Text className="mt-1 text-sm text-typography-500">
                  Накоплено: {formatCurrency(adjustingSavingsGoalRef.current.savedAmount)} из{' '}
                  {formatCurrency(adjustingSavingsGoalRef.current.targetAmount)}
                </Text>
              </Box>
            ) : null}

            <VStack space="xs">
              <Text className="text-sm font-medium text-typography-900">Сумма</Text>
              <Input size="lg" variant="outline">
                <InputField
                  value={savingsGoalAmountDraft}
                  onChangeText={(value) => setSavingsGoalAmountDraft(sanitizeAmountInput(value))}
                  placeholder="0"
                  keyboardType="numeric"
                  returnKeyType="done"
                />
              </Input>
            </VStack>

            <Button
              size="lg"
              action="primary"
              onPress={() => {
                void handleAdjustSavingsGoalAmount();
              }}
              disabled={isSavingsGoalAmountSubmitting}
            >
              <ButtonText>
                {isSavingsGoalAmountSubmitting
                  ? 'Сохраняем...'
                  : savingsGoalAdjustmentType === 'deposit'
                    ? 'Добавить'
                    : 'Снять'}
              </ButtonText>
            </Button>
          </VStack>
        </BottomSheetScrollView>
      </AppBottomSheetModal>
      </>
      ) : null}
    </>
  );
}
