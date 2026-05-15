import Ionicons from '@expo/vector-icons/Ionicons';
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { yupResolver } from '@hookform/resolvers/yup';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import {
  Alert,
  Pressable,
  ScrollView,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as yup from 'yup';

import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { FormInputField } from '@/src/components/form-input-field';
import {
  useCreateIncomeSourceMutation,
  useUpdateIncomeSourceMutation,
} from '@/src/features/income/income.mutations';
import { useIncomeOverviewQuery } from '@/src/features/income/income.queries';
import { IncomeSource, IncomeSourceType } from '@/src/features/income/income.types';
import { formatCurrency } from '@/src/lib/formatters';
import { showSuccessToast } from '@/src/lib/toast';
import Feather from '@expo/vector-icons/Feather';

type IncomeSourceFormValues = {
  description: string;
  title: string;
  typeId: string;
};

const incomeSourceSchema: yup.ObjectSchema<IncomeSourceFormValues> = yup
  .object({
    description: yup
      .string()
      .defined()
      .default('')
      .trim()
      .max(300, 'Описание должно быть не длиннее 300 символов.'),
    title: yup.string().trim().required('Введите название вида дохода.'),
    typeId: yup.string().trim().required('Выберите тип дохода.'),
  })
  .required();
type IncomeSourceModalMode = 'create' | 'edit';

function isNoDataError(error: Error) {
  const message = error.message.toLowerCase();

  return (
    message.includes('0 rows') ||
    message.includes('no rows') ||
    message.includes('json object requested') ||
    message.includes('multiple (or no) rows returned')
  );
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

function getSalaryReceiptText(
  salaryLastReceivedDate: string | null | undefined,
  salaryPayoutDayFrom: number | null | undefined,
  salaryPayoutDayTo: number | null | undefined
) {
  if (salaryLastReceivedDate) {
    return `Последняя зарплата пришла ${formatIncomeDate(salaryLastReceivedDate)}`;
  }

  const payoutDayFrom = salaryPayoutDayFrom ?? 1;
  const payoutDayTo = salaryPayoutDayTo ?? 10;

  return `Придет с ${payoutDayFrom} по ${payoutDayTo} число`;
}

function resolveIncomeTypeIcon(type: IncomeSourceType | null | undefined) {
  const rawIcon = type?.icon?.trim().toLowerCase();
  const slug = type?.slug?.trim().toLowerCase();

  const iconMap: Record<string, ComponentProps<typeof Ionicons>['name']> = {
    briefcase: 'briefcase-outline',
    bonus: 'gift-outline',
    cashback: 'wallet-outline',
    cash: 'cash-outline',
    'cash-outline': 'cash-outline',
    freelance: 'briefcase-outline',
    gift: 'gift-outline',
    heart: 'heart-outline',
    hourly: 'time-outline',
    investment: 'trending-up-outline',
    'more-horizontal': 'ellipsis-horizontal',
    other: 'ellipsis-horizontal',
    'refresh-cw': 'refresh-outline',
    salary: 'cash-outline',
    sale: 'pricetag-outline',
    side_job: 'construct-outline',
    tag: 'pricetag-outline',
    time: 'time-outline',
    tool: 'construct-outline',
    'trending-up': 'trending-up-outline',
    wallet: 'wallet-outline',
  };

  if (rawIcon && iconMap[rawIcon]) {
    return iconMap[rawIcon];
  }

  if (slug && iconMap[slug]) {
    return iconMap[slug];
  }

  return 'sparkles-outline';
}

function getIncomeTypeColor(type: IncomeSourceType | null | undefined) {
  return type?.color?.trim() || '#2563eb';
}

function getIncomeTypeBackgroundColor(type: IncomeSourceType | null | undefined) {
  const color = getIncomeTypeColor(type);

  if (/^#[0-9a-f]{6}$/i.test(color)) {
    return `${color}1F`;
  }

  return 'rgba(37, 99, 235, 0.12)';
}

export default function IncomeScreen() {
  const { data, error, isLoading, isRefetching } = useIncomeOverviewQuery();
  const createIncomeSourceMutation = useCreateIncomeSourceMutation();
  const updateIncomeSourceMutation = useUpdateIncomeSourceMutation();
  const [incomeSourceModalMode, setIncomeSourceModalMode] = useState<IncomeSourceModalMode>('create');
  const [selectedIncomeSource, setSelectedIncomeSource] = useState<IncomeSource | null>(null);
  const [isTypeSelectorOpen, setIsTypeSelectorOpen] = useState(false);
  const [isIncomeSourceActive, setIsIncomeSourceActive] = useState(true);
  const incomeSourceSheetRef = useRef<BottomSheetModal>(null);
  const incomeSourceSheetSnapPoints = useMemo(() => ['78%'], []);
  const { control, handleSubmit, reset, watch } = useForm<IncomeSourceFormValues>({
    defaultValues: {
      title: '',
      description: '',
      typeId: '',
    },
    resolver: yupResolver(incomeSourceSchema),
  });
  const selectedTypeId = watch('typeId');
  const selectedIncomeSourceType = useMemo(
    () => data?.incomeSourceTypes?.find((item) => item.id === selectedTypeId) ?? null,
    [data?.incomeSourceTypes, selectedTypeId]
  );
  const isIncomeSourceMutationPending =
    createIncomeSourceMutation.isPending || updateIncomeSourceMutation.isPending;

  useEffect(() => {
    if (error && !isNoDataError(error)) {
      Alert.alert('Ошибка', error.message);
    }
  }, [error]);

  useEffect(() => {
    const mutationError = createIncomeSourceMutation.error || updateIncomeSourceMutation.error;

    if (mutationError && !isNoDataError(mutationError)) {
      Alert.alert('Ошибка', mutationError.message);
    }
  }, [createIncomeSourceMutation.error, updateIncomeSourceMutation.error]);

  const handleIncomeSourceSheetDismiss = () => {
    setIsTypeSelectorOpen(false);
    setSelectedIncomeSource(null);
  };

  const renderIncomeSourceBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        disappearsOnIndex={-1}
        appearsOnIndex={0}
        pressBehavior={isIncomeSourceMutationPending ? 'none' : 'close'}
      />
    ),
    [isIncomeSourceMutationPending]
  );

  const openCreateIncomeSourceModal = () => {
    setIncomeSourceModalMode('create');
    setSelectedIncomeSource(null);
    setIsIncomeSourceActive(true);
    setIsTypeSelectorOpen(false);
    reset({
      title: '',
      description: '',
      typeId: '',
    });
    requestAnimationFrame(() => {
      incomeSourceSheetRef.current?.present();
    });
  };

  const openEditIncomeSourceModal = (incomeSource: IncomeSource) => {
    setIncomeSourceModalMode('edit');
    setSelectedIncomeSource(incomeSource);
    setIsIncomeSourceActive(incomeSource.isActive);
    setIsTypeSelectorOpen(false);
    reset({
      title: incomeSource.title,
      description: incomeSource.description ?? '',
      typeId: incomeSource.typeId ?? '',
    });
    requestAnimationFrame(() => {
      incomeSourceSheetRef.current?.present();
    });
  };

  const closeIncomeSourceModal = () => {
    if (isIncomeSourceMutationPending) {
      return;
    }

    incomeSourceSheetRef.current?.dismiss();
  };

  const handleSaveIncomeSource = handleSubmit(async (values) => {
    const payload = {
      title: values.title.trim(),
      description: values.description.trim() || null,
      typeId: values.typeId,
    };

    if (incomeSourceModalMode === 'edit' && selectedIncomeSource) {
      await updateIncomeSourceMutation.mutateAsync({
        id: selectedIncomeSource.id,
        isActive: isIncomeSourceActive,
        ...payload,
      });
      showSuccessToast({
        text1: 'Готово',
        text2: 'Вид дохода обновлен.',
      });
    } else {
      await createIncomeSourceMutation.mutateAsync(payload);
      showSuccessToast({
        text1: 'Готово',
        text2: 'Вид дохода добавлен.',
      });
    }

    closeIncomeSourceModal();
  });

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
            <Heading size="2xl" className="text-typography-900">
              Доходы
            </Heading>
            <Text className="text-sm text-typography-500">
              {isLoading
                ? 'Загружаем доходы...'
                : isRefetching
                  ? 'Обновляем доходы в фоне...'
                  : 'Здесь собраны зарплата и дополнительные поступления.'}
            </Text>
          </VStack>

          <Box className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-5">
            <VStack space="sm">
              <Box className="flex-row items-center justify-between">
                <Text className="text-sm text-typography-500">Зарплата</Text>
                <Pressable
                  onPress={() => router.push('/salary-change')}
                  className="h-10 w-10 items-center justify-center rounded-full bg-primary-100"
                >
                  <Feather name="edit" size={20} color="#ffffff" />
                </Pressable>
              </Box>
              <Heading size="2xl" className="text-typography-900">
                {data?.salaryAmount == null ? 'Не указана' : formatCurrency(data.salaryAmount)}
              </Heading>
              <Text className="text-sm text-typography-500">
                {getSalaryReceiptText(
                  data?.salaryLastReceivedDate,
                  data?.salaryPayoutDayFrom,
                  data?.salaryPayoutDayTo
                )}
              </Text>
            </VStack>
          </Box>

          <VStack space="md">
            <Box className="flex-row items-center justify-between">
              <Heading size="lg" className="text-typography-900">
                Виды доходов
              </Heading>
              <Pressable
                onPress={openCreateIncomeSourceModal}
                className="h-10 w-10 items-center justify-center rounded-full bg-primary-100"
              >
                <Feather name="plus" size={22} color="#ffffff" />
              </Pressable>
            </Box>

            {data?.incomeSources?.length ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingRight: 8 }}
              >
                {data.incomeSources.map((item) => {
                  const iconName = resolveIncomeTypeIcon(item.type);
                  const iconColor = getIncomeTypeColor(item.type);
                  const iconBackgroundColor = getIncomeTypeBackgroundColor(item.type);

                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => openEditIncomeSourceModal(item)}
                      className="mr-4 items-center"
                      style={{ opacity: item.isActive ? 1 : 0.45, width: 88 }}
                    >
                      <Box
                        className="mb-2 h-16 w-16 items-center justify-center rounded-2xl"
                        style={{ backgroundColor: iconBackgroundColor }}
                      >
                        <Ionicons name={iconName} size={26} color={iconColor} />
                      </Box>
                      <Text className="text-center text-sm text-typography-900">{item.title}</Text>
                      {!item.isActive ? (
                        <Text className="mt-1 text-center text-xs text-typography-500">
                          Неактивен
                        </Text>
                      ) : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : (
              <Box className="rounded-2xl border border-dashed border-outline-300 bg-background-50 px-5 py-5">
                <Text className="text-sm text-typography-500">
                  Виды доходов пока не добавлены. Нажмите на плюсик, чтобы создать первый.
                </Text>
              </Box>
            )}
          </VStack>

          <VStack space="md">
            <Heading size="lg" className="text-typography-900">
              Доп доходы
            </Heading>

            {data?.additionalIncomes?.length ? (
              data.additionalIncomes.map((item) => (
                <Box
                  key={item.id}
                  className="rounded-2xl border border-outline-200 bg-background-50 px-5 py-4"
                >
                  <VStack space="xs">
                    <Text className="text-base text-typography-900">{item.title}</Text>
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
                <Text className="text-sm text-typography-500">
                  Дополнительных доходов пока нет.
                </Text>
              </Box>
            )}
          </VStack>
        </VStack>
      </ScrollView>

      <BottomSheetModal
        ref={incomeSourceSheetRef}
        snapPoints={incomeSourceSheetSnapPoints}
        enablePanDownToClose={!isIncomeSourceMutationPending}
        backdropComponent={renderIncomeSourceBackdrop}
        onDismiss={handleIncomeSourceSheetDismiss}
        keyboardBehavior="interactive"
        keyboardBlurBehavior="restore"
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
                {incomeSourceModalMode === 'edit' ? 'Редактировать вид дохода' : 'Новый вид дохода'}
              </Heading>
              <Pressable
                onPress={closeIncomeSourceModal}
                className="h-10 w-10 items-center justify-center rounded-full bg-background-50"
              >
                <Ionicons name="close" size={20} color="#111827" />
              </Pressable>
            </Box>

            <VStack space="xs">
              <Text className="text-sm text-typography-500">Тип дохода</Text>
              <Pressable
                onPress={() => setIsTypeSelectorOpen((current) => !current)}
                className="rounded-2xl border border-outline-200 bg-background-50 px-4 py-4"
              >
                <Box className="flex-row items-center justify-between">
                  <Box className="flex-row items-center">
                    {selectedIncomeSourceType ? (
                      <Box
                        className="mr-3 h-10 w-10 items-center justify-center rounded-xl"
                        style={{
                          backgroundColor: getIncomeTypeBackgroundColor(selectedIncomeSourceType),
                        }}
                      >
                        <Ionicons
                          name={resolveIncomeTypeIcon(selectedIncomeSourceType)}
                          size={18}
                          color={getIncomeTypeColor(selectedIncomeSourceType)}
                        />
                      </Box>
                    ) : null}
                    <Text className="text-base text-typography-900">
                      {selectedIncomeSourceType?.title ?? 'Выберите тип дохода'}
                    </Text>
                  </Box>
                  <Ionicons
                    name={isTypeSelectorOpen ? 'chevron-up' : 'chevron-down'}
                    size={18}
                    color="#6b7280"
                  />
                </Box>
              </Pressable>
              {isTypeSelectorOpen ? (
                <Box className="rounded-2xl border border-outline-200 bg-background-0">
                  {data?.incomeSourceTypes?.length ? (
                    data.incomeSourceTypes.map((item) => (
                      <Pressable
                        key={item.id}
                        onPress={() => {
                          reset(
                            {
                              title: watch('title'),
                              description: watch('description'),
                              typeId: item.id,
                            },
                            {
                              keepDirty: true,
                              keepTouched: true,
                            }
                          );
                          setIsTypeSelectorOpen(false);
                        }}
                        className="flex-row items-center px-4 py-3"
                      >
                        <Box
                          className="mr-3 h-10 w-10 items-center justify-center rounded-xl"
                          style={{ backgroundColor: getIncomeTypeBackgroundColor(item) }}
                        >
                          <Ionicons
                            name={resolveIncomeTypeIcon(item)}
                            size={18}
                            color={getIncomeTypeColor(item)}
                          />
                        </Box>
                        <Text className="flex-1 text-base text-typography-900">{item.title}</Text>
                        {selectedTypeId === item.id ? (
                          <Ionicons name="checkmark" size={18} color="#2563eb" />
                        ) : null}
                      </Pressable>
                    ))
                  ) : (
                    <Text className="px-4 py-4 text-sm text-typography-500">
                      Сначала добавьте системные типы доходов в базе.
                    </Text>
                  )}
                </Box>
              ) : null}
            </VStack>

            <FormInputField
              control={control}
              name="title"
              label="Название"
              helperText="Например: Лендинги для клиентов или Зарплата."
              inputProps={{
                placeholder: 'Введите название',
                returnKeyType: 'next',
              }}
            />

            <FormInputField
              control={control}
              name="description"
              label="Описание"
              helperText="Необязательно. Можно коротко описать источник дохода."
              inputProps={{
                placeholder: 'Например: проекты через знакомых',
                multiline: true,
                numberOfLines: 4,
                textAlignVertical: 'top',
              }}
            />

            {incomeSourceModalMode === 'edit' ? (
              <Box className="rounded-2xl border border-outline-200 bg-background-50 px-4 py-4">
                <Box className="flex-row items-center justify-between">
                  <VStack space="xs" className="flex-1 pr-4">
                    <Text className="text-base text-typography-900">Активный вид дохода</Text>
                    <Text className="text-sm text-typography-500">
                      Неактивные виды доходов остаются в истории, но становятся приглушенными.
                    </Text>
                  </VStack>
                  <Switch value={isIncomeSourceActive} onValueChange={setIsIncomeSourceActive} />
                </Box>
              </Box>
            ) : null}

            <Button
              size="lg"
              action="primary"
              onPress={handleSaveIncomeSource}
              disabled={isIncomeSourceMutationPending}
            >
              <ButtonText>
                {isIncomeSourceMutationPending
                  ? 'Сохраняем...'
                  : incomeSourceModalMode === 'edit'
                    ? 'Сохранить изменения'
                    : 'Создать вид дохода'}
              </ButtonText>
            </Button>
          </VStack>
        </BottomSheetScrollView>
      </BottomSheetModal>
    </SafeAreaView>
  );
}
