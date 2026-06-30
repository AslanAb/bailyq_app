import { yupResolver } from '@hookform/resolvers/yup';
import Feather from '@expo/vector-icons/Feather';
import {
  BottomSheetBackdrop,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { forwardRef, useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { useForm } from 'react-hook-form';
import { Keyboard, Platform, Pressable } from 'react-native';

import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { FormInputField } from '@/src/components/form-input-field';
import {
  AppBottomSheetModal,
  type AppBottomSheetModalRef,
} from '@/src/components/app-bottom-sheet-modal';
import { DEFAULT_SALARY_DAY_OF_MONTH } from '@/src/features/profile/profile.constants';
import { useUpdateSalaryDayOfMonthMutation } from '@/src/features/profile/profile.mutations';
import {
  salaryDaySchema,
  sanitizeSalaryDayInput,
  type SalaryDayFormValues,
} from '@/src/features/profile/salary-day-form';
import { showErrorToast, showSuccessToast } from '@/src/lib/toast';
import { ZhanekoColors } from '@/src/theme/colors';
import { SCREEN_HORIZONTAL_PADDING } from '@/src/theme/layout';

type SalaryDaySheetProps = {
  salaryDayOfMonth: number;
};

export const SalaryDaySheet = forwardRef<AppBottomSheetModalRef, SalaryDaySheetProps>(
  function SalaryDaySheet({ salaryDayOfMonth }, ref) {
    const scrollRef = useRef<ComponentRef<typeof BottomSheetScrollView>>(null);
    const [keyboardInset, setKeyboardInset] = useState(0);
    const snapPoints = useMemo(() => ['52%', '92%'], []);
    const updateSalaryDayMutation = useUpdateSalaryDayOfMonthMutation();

    const {
      control,
      handleSubmit,
      reset,
      watch,
    } = useForm<SalaryDayFormValues>({
      defaultValues: {
        salaryDayOfMonth: String(salaryDayOfMonth),
      },
      resolver: yupResolver(salaryDaySchema),
    });

    const salaryDayValue = watch('salaryDayOfMonth');

    useEffect(() => {
      reset({
        salaryDayOfMonth: String(salaryDayOfMonth),
      });
    }, [reset, salaryDayOfMonth]);

    useEffect(() => {
      const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
      const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

      const showSubscription = Keyboard.addListener(showEvent, (event) => {
        setKeyboardInset(event.endCoordinates.height);

        if (typeof ref !== 'function' && ref?.current) {
          ref.current.snapToIndex(1);
        }

        requestAnimationFrame(() => {
          scrollRef.current?.scrollToEnd({ animated: true });
        });
      });

      const hideSubscription = Keyboard.addListener(hideEvent, () => {
        setKeyboardInset(0);

        if (typeof ref !== 'function' && ref?.current) {
          ref.current.snapToIndex(0);
        }
      });

      return () => {
        showSubscription.remove();
        hideSubscription.remove();
      };
    }, [ref]);

    const handleInputFocus = useCallback(() => {
      if (typeof ref !== 'function' && ref?.current) {
        ref.current.snapToIndex(1);
      }

      requestAnimationFrame(() => {
        scrollRef.current?.scrollToEnd({ animated: true });
      });
    }, [ref]);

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

    const handleDismiss = useCallback(() => {
      reset({
        salaryDayOfMonth: String(salaryDayOfMonth),
      });
    }, [reset, salaryDayOfMonth]);

    const handleSave = handleSubmit(async ({ salaryDayOfMonth: nextSalaryDayOfMonth }) => {
      const parsedSalaryDayOfMonth = Number.parseInt(nextSalaryDayOfMonth, 10);

      try {
        await updateSalaryDayMutation.mutateAsync(parsedSalaryDayOfMonth);
        reset({ salaryDayOfMonth: String(parsedSalaryDayOfMonth) });

        if (typeof ref !== 'function' && ref?.current) {
          ref.current.dismiss();
        }

        showSuccessToast({
          text1: 'Готово',
          text2: 'Плановая дата зарплаты обновлена.',
        });
      } catch (error) {
        showErrorToast({
          text1: 'Не удалось сохранить',
          text2: error instanceof Error ? error.message : 'Попробуйте позже.',
        });
      }
    });

    return (
      <AppBottomSheetModal
        ref={ref}
        snapPoints={snapPoints}
        index={0}
        keyboardBehavior="extend"
        onDismiss={handleDismiss}
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={{ backgroundColor: ZhanekoColors.textMuted }}
        backgroundStyle={{ backgroundColor: ZhanekoColors.bottomSheetBg }}
      >
        <BottomSheetScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: SCREEN_HORIZONTAL_PADDING,
            paddingTop: 8,
            paddingBottom: 32 + Math.max(keyboardInset * 0.35, 0),
          }}
        >
          <VStack space="lg">
            <Box className="flex-row items-center justify-between">
              <Heading size="lg" className="text-typography-900">
                Плановая дата зарплаты
              </Heading>
              <Pressable
                onPress={() => {
                  if (typeof ref !== 'function' && ref?.current) {
                    ref.current.dismiss();
                  }
                }}
                className="h-10 w-10 items-center justify-center rounded-full bg-card"
                accessibilityLabel="Закрыть"
              >
                <Feather name="x" size={18} color={ZhanekoColors.icon} />
              </Pressable>
            </Box>

            <Text className="text-sm text-typography-500">
              Используется для расчёта блока «Сегодня можно потратить» и дней до зарплаты.
            </Text>

            <Box className="rounded-2xl border border-outline-200 bg-card px-4 py-4">
              <Text className="text-sm text-typography-500">Сейчас</Text>
              <Text className="text-lg font-semibold text-typography-900">
                {salaryDayOfMonth || DEFAULT_SALARY_DAY_OF_MONTH} число месяца
              </Text>
            </Box>

            <FormInputField
              control={control}
              name="salaryDayOfMonth"
              label="День месяца"
              transformValue={sanitizeSalaryDayInput}
              inputProps={{
                placeholder: 'Например, 10',
                keyboardType: 'number-pad',
                onFocus: handleInputFocus,
              }}
            />

            <Button
              size="lg"
              action="primary"
              onPress={() => {
                void handleSave();
              }}
              disabled={updateSalaryDayMutation.isPending || !salaryDayValue?.trim()}
            >
              <ButtonText>
                {updateSalaryDayMutation.isPending ? 'Сохраняем...' : 'Сохранить день зарплаты'}
              </ButtonText>
            </Button>
          </VStack>
        </BottomSheetScrollView>
      </AppBottomSheetModal>
    );
  }
);
