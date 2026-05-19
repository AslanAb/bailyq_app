import Feather from '@expo/vector-icons/Feather';
import {
  BottomSheetBackdrop,
  BottomSheetFlatList,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { yupResolver } from '@hookform/resolvers/yup';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView } from 'react-native';
import { Sortable, SortableItem, type SortableRenderItemProps } from 'react-native-reanimated-dnd';
import { SafeAreaView } from 'react-native-safe-area-context';
import ColorPicker, {
  HueSlider,
  InputWidget,
  Panel1,
  Preview,
  type ColorPickerRef,
} from 'reanimated-color-picker';
import * as yup from 'yup';

import { Box } from '@/components/ui/box';
import { Button, ButtonText } from '@/components/ui/button';
import { Heading } from '@/components/ui/heading';
import { Input, InputField } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { VStack } from '@/components/ui/vstack';
import { FormInputField } from '@/src/components/form-input-field';
import {
  defaultIncomeCategoryIcon,
  getIncomeCategoryBackgroundColor,
  getIncomeCategoryColor,
  incomeCategoryColorOptions,
  incomeCategoryIconOptions,
  resolveIncomeCategoryIcon,
} from '@/src/features/income/income-category-ui';
import {
  useCreateIncomeCategoryMutation,
  useSaveQuickIncomeCategoriesMutation,
} from '@/src/features/income/income.mutations';
import { useIncomeSettingsQuery } from '@/src/features/income/income.queries';
import { IncomeCategory, QuickIncomeCategory } from '@/src/features/income/income.types';
import { showErrorToast, showInfoToast, showSuccessToast } from '@/src/lib/toast';

const SORTABLE_ITEM_HEIGHT = 88;
const ICON_GRID_COLUMNS = 3;

type IncomeCategoryFormValues = {
  color: string;
  icon: string;
  title: string;
};

const incomeCategorySchema: yup.ObjectSchema<IncomeCategoryFormValues> = yup
  .object({
    title: yup.string().trim().required('Введите название вида дохода.'),
    icon: yup.string().trim().required('Выберите иконку.'),
    color: yup
      .string()
      .trim()
      .required('Выберите цвет.')
      .matches(/^#[0-9a-f]{6}$/i, 'Цвет должен быть в формате HEX, например #2563EB.'),
  })
  .required();

function createTemporaryQuickCategory(category: IncomeCategory, index: number): QuickIncomeCategory {
  return {
    ...category,
    quickEntryId: `temp-${category.id}`,
    quickSortOrder: index * 10,
  };
}

function isSameQuickOrder(left: QuickIncomeCategory[], right: QuickIncomeCategory[]) {
  if (left.length !== right.length) {
    return false;
  }

  return left.every((item, index) => item.id === right[index]?.id);
}

function isSameQuickIds(left: string[], right: QuickIncomeCategory[]) {
  if (left.length !== right.length) {
    return false;
  }

  return left.every((item, index) => item === right[index]?.id);
}

function IncomeCategoryCard({
  category,
  onPress,
  badgeText,
}: {
  badgeText?: string;
  category: IncomeCategory;
  onPress?: () => void;
}) {
  const iconName = resolveIncomeCategoryIcon(category);
  const iconColor = getIncomeCategoryColor(category);
  const iconBackgroundColor = getIncomeCategoryBackgroundColor(category);

  return (
    <Pressable onPress={onPress} disabled={!onPress} className="mr-4 mb-4 items-center">
      <Box style={{ opacity: category.isActive ? 1 : 0.45, width: 92 }}>
        <Box className="items-center">
          <Box
            className="mb-2 h-16 w-16 items-center justify-center rounded-2xl"
            style={{ backgroundColor: iconBackgroundColor }}
          >
            <Feather name={iconName} size={24} color={iconColor} />
          </Box>
          <Text className="text-center text-sm text-typography-900">{category.title}</Text>
          {badgeText ? (
            <Text className="mt-1 text-center text-xs text-primary-700">{badgeText}</Text>
          ) : null}
        </Box>
      </Box>
    </Pressable>
  );
}

function AddCategoryCard({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} className="mr-4 mb-4 items-center">
      <Box style={{ width: 92 }}>
        <Box className="items-center">
          <Box className="mb-2 h-16 w-16 items-center justify-center rounded-2xl border border-dashed border-outline-300 bg-background-0">
            <Feather name="plus" size={24} color="#2563eb" />
          </Box>
          <Text className="text-center text-sm text-primary-700">Добавить</Text>
        </Box>
      </Box>
    </Pressable>
  );
}

function QuickIncomeRow({
  item,
  onDrop,
  onRemove,
  sortableProps,
}: {
  item: QuickIncomeCategory;
  onDrop: (id: string, position: number, allPositions?: { [id: string]: number }) => void;
  onRemove: (id: string) => void;
  sortableProps: SortableRenderItemProps<QuickIncomeCategory>;
}) {
  const iconName = resolveIncomeCategoryIcon(item);
  const iconColor = getIncomeCategoryColor(item);
  const iconBackgroundColor = getIncomeCategoryBackgroundColor(item);

  return (
    <SortableItem<QuickIncomeCategory>
      {...sortableProps}
      id={item.id}
      data={item}
      onDrop={onDrop}
      style={{ marginBottom: 12 }}
    >
      <Box className="rounded-2xl border border-outline-200 bg-background-50 px-4 py-3">
        <Box className="flex-row items-center">
          <Box
            className="mr-3 h-12 w-12 items-center justify-center rounded-2xl"
            style={{ backgroundColor: iconBackgroundColor }}
          >
            <Feather name={iconName} size={20} color={iconColor} />
          </Box>

          <Text className="flex-1 text-base font-medium text-typography-900">{item.title}</Text>

          <Pressable
            onPress={() => onRemove(item.id)}
            className="mr-2 h-9 w-9 items-center justify-center rounded-full bg-background-100"
          >
            <Feather name="x" size={16} color="#6b7280" />
          </Pressable>

          <SortableItem.Handle style={{ justifyContent: 'center', alignItems: 'center' }}>
            <Box className="h-9 w-9 items-center justify-center rounded-full bg-background-100">
              <Feather name="menu" size={16} color="#6b7280" />
            </Box>
          </SortableItem.Handle>
        </Box>
      </Box>
    </SortableItem>
  );
}

export default function IncomeSettingsScreen() {
  const { data, error, isLoading, isRefetching } = useIncomeSettingsQuery();
  const saveQuickCategoriesMutation = useSaveQuickIncomeCategoriesMutation();
  const createIncomeCategoryMutation = useCreateIncomeCategoryMutation();
  const [categories, setCategories] = useState<IncomeCategory[]>([]);
  const [quickCategories, setQuickCategories] = useState<QuickIncomeCategory[]>([]);
  const [savedQuickCategoryIds, setSavedQuickCategoryIds] = useState<string[]>([]);
  const [iconSearchQuery, setIconSearchQuery] = useState('');
  const [pendingColor, setPendingColor] = useState(incomeCategoryColorOptions[0] ?? '#2563EB');
  const colorPickerRef = useRef<ColorPickerRef>(null);
  const createSheetRef = useRef<BottomSheetModal>(null);
  const iconSheetRef = useRef<BottomSheetModal>(null);
  const colorSheetRef = useRef<BottomSheetModal>(null);
  const defaultListSheetRef = useRef<BottomSheetModal>(null);
  const createSheetSnapPoints = useMemo(() => ['82%'], []);
  const iconSheetSnapPoints = useMemo(() => ['86%'], []);
  const colorSheetSnapPoints = useMemo(() => ['88%'], []);
  const defaultListSheetSnapPoints = useMemo(() => ['65%'], []);
  const quickCategoryIds = useMemo(() => new Set(quickCategories.map((item) => item.id)), [quickCategories]);
  const hasUnsavedQuickChanges = useMemo(
    () => !isSameQuickIds(savedQuickCategoryIds, quickCategories),
    [quickCategories, savedQuickCategoryIds]
  );
  const availableCategoriesForDefaultList = useMemo(
    () => categories.filter((item) => !quickCategoryIds.has(item.id)),
    [categories, quickCategoryIds]
  );
  const filteredIconOptions = useMemo(() => {
    const query = iconSearchQuery.trim().toLowerCase();

    if (!query) {
      return incomeCategoryIconOptions;
    }

    return incomeCategoryIconOptions.filter((item) => item.name.includes(query));
  }, [iconSearchQuery]);
  const {
    control,
    formState: { errors },
    handleSubmit,
    reset,
    setValue,
    watch,
  } = useForm<IncomeCategoryFormValues>({
    defaultValues: {
      title: '',
      icon: defaultIncomeCategoryIcon,
      color: incomeCategoryColorOptions[0] ?? '#2563EB',
    },
    resolver: yupResolver(incomeCategorySchema),
    shouldFocusError: true,
  });
  const selectedTitle = watch('title');
  const selectedIcon = watch('icon');
  const selectedColor = watch('color');
  const iconSheetListHeader = useMemo(
    () => (
      <VStack space="md" style={{ paddingHorizontal: 24, paddingTop: 8, paddingBottom: 16 }}>
        <Box className="flex-row items-center justify-between">
          <Heading size="lg" className="text-typography-900">
            Выбрать иконку
          </Heading>
          <Pressable
            onPress={() => iconSheetRef.current?.dismiss()}
            className="h-10 w-10 items-center justify-center rounded-full bg-background-50"
          >
            <Feather name="x" size={18} color="#111827" />
          </Pressable>
        </Box>

        <Input size="lg" variant="outline">
          <InputField
            value={iconSearchQuery}
            onChangeText={setIconSearchQuery}
            placeholder="Поиск по имени иконки"
            autoCapitalize="none"
            autoCorrect={false}
          />
        </Input>
      </VStack>
    ),
    [iconSearchQuery]
  );

  useEffect(() => {
    if (data) {
      setCategories(data.categories);
      setSavedQuickCategoryIds(data.quickCategories.map((item) => item.id));

      if (!hasUnsavedQuickChanges || !quickCategories.length) {
        setQuickCategories(data.quickCategories);
      }
    }
  }, [data, hasUnsavedQuickChanges, quickCategories.length]);

  useEffect(() => {
    if (error) {
      showErrorToast({
        text1: 'Ошибка',
        text2: error.message,
      });
    }
  }, [error]);

  useEffect(() => {
    const mutationError = saveQuickCategoriesMutation.error || createIncomeCategoryMutation.error;

    if (mutationError) {
      showErrorToast({
        text1: 'Ошибка',
        text2: mutationError.message,
      });
    }
  }, [createIncomeCategoryMutation.error, saveQuickCategoriesMutation.error]);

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

  const resetCreateCategoryForm = useCallback(() => {
    reset({
      title: '',
      icon: defaultIncomeCategoryIcon,
      color: incomeCategoryColorOptions[0] ?? '#2563EB',
    });
    setPendingColor(incomeCategoryColorOptions[0] ?? '#2563EB');
    setIconSearchQuery('');
  }, [reset]);

  const openCreateSheet = useCallback(() => {
    resetCreateCategoryForm();
    createSheetRef.current?.present();
  }, [resetCreateCategoryForm]);

  const openDefaultListSheet = useCallback(() => {
    defaultListSheetRef.current?.present();
  }, []);

  const openIconSheet = useCallback(() => {
    setIconSearchQuery('');
    iconSheetRef.current?.present();
  }, []);

  const openColorSheet = useCallback(() => {
    setPendingColor(selectedColor);
    colorSheetRef.current?.present();
  }, [selectedColor]);

  useEffect(() => {
    if (colorSheetRef.current) {
      colorPickerRef.current?.setColor(pendingColor, 0);
    }
  }, [pendingColor]);

  const handleAddToQuick = useCallback(
    (category: IncomeCategory) => {
      if (quickCategoryIds.has(category.id)) {
        showInfoToast({
          text1: 'Уже добавлено',
          text2: 'Этот вид дохода уже есть в дефолтном списке.',
        });
        return;
      }

      setQuickCategories((current) => [...current, createTemporaryQuickCategory(category, current.length)]);
      defaultListSheetRef.current?.dismiss();
    },
    [quickCategoryIds]
  );

  const handleRemoveQuickCategory = useCallback((categoryId: string) => {
    setQuickCategories((current) => current.filter((item) => item.id !== categoryId));
  }, []);

  const handleQuickCategoryDrop = useCallback(
    (_id: string, _position: number, allPositions?: { [id: string]: number }) => {
      if (!allPositions) {
        return;
      }

      const nextQuickCategories = [...quickCategories].sort(
        (left, right) => (allPositions[left.id] ?? 0) - (allPositions[right.id] ?? 0)
      );

      if (isSameQuickOrder(quickCategories, nextQuickCategories)) {
        return;
      }

      setQuickCategories(nextQuickCategories);
    },
    [quickCategories]
  );

  const handleSaveQuickCategories = useCallback(async () => {
    const nextQuickCategoryIds = quickCategories.map((item) => item.id);

    await saveQuickCategoriesMutation.mutateAsync(nextQuickCategoryIds);
    setSavedQuickCategoryIds(nextQuickCategoryIds);
    showSuccessToast({
      text1: 'Готово',
      text2: 'Дефолтный список доходов сохранен.',
    });
  }, [quickCategories, saveQuickCategoriesMutation]);

  const handleSelectIcon = useCallback(
    (iconName: ComponentProps<typeof Feather>['name']) => {
      setValue('icon', iconName, { shouldValidate: true });
      iconSheetRef.current?.dismiss();
    },
    [setValue]
  );
  const renderIconOption = useCallback(
    ({
      item,
    }: {
      item: (typeof incomeCategoryIconOptions)[number];
    }) => {
      const isSelected = selectedIcon === item.name;

      return (
        <Box style={{ flex: 1 / ICON_GRID_COLUMNS, paddingHorizontal: 6, marginBottom: 12 }}>
          <Pressable
            onPress={() => handleSelectIcon(item.name)}
            className="rounded-2xl border px-3 py-3"
            style={{
              minHeight: 76,
              borderColor: isSelected ? '#2563eb' : '#e5e7eb',
              backgroundColor: isSelected ? '#dbeafe' : '#ffffff',
            }}
          >
            <VStack space="xs" className="items-center">
              <Feather name={item.name} size={18} color="#111827" />
              <Text className="text-center text-[11px] text-typography-900">{item.name}</Text>
            </VStack>
          </Pressable>
        </Box>
      );
    },
    [handleSelectIcon, selectedIcon]
  );

  const handleApplyColor = useCallback(() => {
    setValue('color', pendingColor, { shouldValidate: true });
    colorSheetRef.current?.dismiss();
  }, [pendingColor, setValue]);

  const handleCreateIncomeCategory = handleSubmit(
    async (values) => {
      await createIncomeCategoryMutation.mutateAsync({
        title: values.title,
        icon: values.icon,
        color: values.color,
      });

      createSheetRef.current?.dismiss();
      showSuccessToast({
        text1: 'Готово',
        text2: 'Новый вид дохода добавлен.',
      });
    },
    () => { }
  );

  return (
    <SafeAreaView className="flex-1 bg-background-0">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: 24,
            paddingTop: 24,
            paddingBottom: 96,
          }}
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <VStack space="lg">
            <Box className="flex-row items-center justify-between">
              <Pressable onPress={() => router.back()} className="h-10 w-10 items-center justify-center">
                <Feather name="arrow-left" size={20} color="#111827" />
              </Pressable>

              <Heading size="lg" className="text-typography-900">
                Виды доходов
              </Heading>

              <Box className="h-10 w-10" />
            </Box>

            <Pressable
              onPress={() => router.push('/salary-change')}
              className="rounded-3xl border border-outline-200 bg-background-50 px-5 py-4"
            >
              <Box className="flex-row items-center justify-between">
                <VStack space="xs">
                  <Heading size="sm" className="text-typography-900">
                    Изменить зарплату
                  </Heading>
                  <Text className="text-sm text-typography-500">
                    Открыть экран редактирования зарплаты.
                  </Text>
                </VStack>
                <Box className="h-10 w-10 items-center justify-center rounded-full bg-primary-100">
                  <Feather name="edit" size={18} color="#ffffff" />
                </Box>
              </Box>
            </Pressable>

            <Box className="rounded-3xl border border-outline-200 bg-background-50 px-5 py-5">
              <VStack space="md">
                <VStack space="xs">
                  <Heading size="md" className="text-typography-900">
                    Все виды доходов
                  </Heading>
                  <Text className="text-xs text-typography-500">
                    {isLoading
                      ? 'Загружаем виды доходов...'
                      : isRefetching
                        ? 'Обновляем данные...'
                        : `${categories.length} видов доходов доступно.`}
                  </Text>
                </VStack>

                <Box className="flex-row flex-wrap">
                  {categories.map((category) => (
                    <IncomeCategoryCard
                      key={category.id}
                      category={category}
                    />
                  ))}
                  <AddCategoryCard onPress={openCreateSheet} />
                </Box>
              </VStack>
            </Box>

            <Box className="rounded-3xl border border-outline-200 bg-transparent px-5 py-5">
              <VStack space="md">
                <Box className="flex-row items-center justify-between">
                  <Heading size="md" className="text-typography-900">
                    Дефолтный список доходов
                  </Heading>
                  <Button
                    size="sm"
                    action="primary"
                    onPress={openDefaultListSheet}
                    disabled={!availableCategoriesForDefaultList.length}
                  >
                    <ButtonText>Добавить</ButtonText>
                  </Button>
                </Box>

                {hasUnsavedQuickChanges && (
                  <Text className="text-xs text-warning-700">
                    Есть несохраненные изменения. Нажмите `Сохранить`, чтобы записать итоговый
                    список.
                  </Text>
                )}

                {quickCategories.length ? (
                  <Sortable
                    data={quickCategories}
                    itemHeight={SORTABLE_ITEM_HEIGHT}
                    useFlatList={false}
                    renderItem={(sortableProps) => (
                      <QuickIncomeRow
                        key={sortableProps.item.id}
                        item={sortableProps.item}
                        onDrop={(id, position, allPositions) => {
                          handleQuickCategoryDrop(id, position, allPositions);
                        }}
                        sortableProps={sortableProps}
                        onRemove={(categoryId) => {
                          handleRemoveQuickCategory(categoryId);
                        }}
                      />
                    )}
                  />
                ) : (
                  <Box className="rounded-2xl border border-dashed border-outline-300 bg-background-0 px-4 py-6">
                    <Text className="text-center text-sm text-typography-500">
                      Дефолтный список пуст. Нажмите `Добавить`, чтобы выбрать виды доходов из
                      существующих.
                    </Text>
                  </Box>
                )}

                <Button
                  size="lg"
                  action="primary"
                  onPress={handleSaveQuickCategories}
                  disabled={!hasUnsavedQuickChanges || saveQuickCategoriesMutation.isPending}
                >
                  <ButtonText>
                    {saveQuickCategoriesMutation.isPending
                      ? 'Сохраняем...'
                      : 'Сохранить дефолтный список'}
                  </ButtonText>
                </Button>
              </VStack>
            </Box>
          </VStack>
        </ScrollView>
      </KeyboardAvoidingView>

      <BottomSheetModal
        ref={createSheetRef}
        snapPoints={createSheetSnapPoints}
        onDismiss={resetCreateCategoryForm}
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
                Новый вид дохода
              </Heading>
              <Pressable
                onPress={() => createSheetRef.current?.dismiss()}
                className="h-10 w-10 items-center justify-center rounded-full bg-background-50"
              >
                <Feather name="x" size={18} color="#111827" />
              </Pressable>
            </Box>

            <FormInputField
              control={control}
              name="title"
              label="Название"
              helperText="Например: Подработка по выходным."
              inputProps={{
                placeholder: 'Введите название',
                returnKeyType: 'done',
              }}
            />

            <VStack space="xs">
              <Text className="text-sm text-typography-500">Иконка</Text>
              <Pressable
                onPress={openIconSheet}
                className="rounded-2xl border border-outline-200 bg-background-0 px-4 py-4"
              >
                <Box className="flex-row items-center justify-between">
                  <Box className="flex-row items-center">
                    <Box className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-background-100">
                      <Feather
                        name={selectedIcon as ComponentProps<typeof Feather>['name']}
                        size={18}
                        color="#111827"
                      />
                    </Box>
                    <VStack space="xs">
                      <Text className="text-base text-typography-900">Выбрать иконку</Text>
                      <Text className="text-xs text-typography-500">{selectedIcon}</Text>
                    </VStack>
                  </Box>
                  <Feather name="chevron-right" size={18} color="#6b7280" />
                </Box>
              </Pressable>
              {!!errors.icon?.message && (
                <Text className="text-sm text-error-600">{errors.icon.message}</Text>
              )}
            </VStack>

            <VStack space="xs">
              <Text className="text-sm text-typography-500">Цвет</Text>
              <Pressable
                onPress={openColorSheet}
                className="rounded-2xl border border-outline-200 bg-background-0 px-4 py-4"
              >
                <Box className="flex-row items-center justify-between">
                  <Box className="flex-row items-center">
                    <Box
                      className="mr-3 h-10 w-10 rounded-full border border-outline-200"
                      style={{ backgroundColor: selectedColor }}
                    />
                    <VStack space="xs">
                      <Text className="text-base text-typography-900">Выбрать цвет</Text>
                      <Text className="text-xs text-typography-500">{selectedColor}</Text>
                    </VStack>
                  </Box>
                  <Feather name="chevron-right" size={18} color="#6b7280" />
                </Box>
              </Pressable>
              {!!errors.color?.message && (
                <Text className="text-sm text-error-600">{errors.color.message}</Text>
              )}
            </VStack>

            <Box className="rounded-2xl border border-outline-200 bg-background-0 px-4 py-4">
              <Text className="mb-3 text-sm text-typography-500">Предпросмотр</Text>
              <Box className="flex-row items-center">
                <Box
                  className="mr-3 h-12 w-12 items-center justify-center rounded-2xl"
                  style={{
                    backgroundColor: /^#[0-9a-f]{6}$/i.test(selectedColor)
                      ? `${selectedColor}1F`
                      : 'rgba(37, 99, 235, 0.12)',
                  }}
                >
                  <Feather
                    name={selectedIcon as ComponentProps<typeof Feather>['name']}
                    size={20}
                    color={selectedColor}
                  />
                </Box>
                <Text className="text-base font-medium text-typography-900">
                  {selectedTitle.trim() || 'Новый вид дохода'}
                </Text>
              </Box>
            </Box>

            <Button
              size="lg"
              action="primary"
              onPress={() => {
                void handleCreateIncomeCategory();
              }}
              disabled={createIncomeCategoryMutation.isPending}
            >
              <ButtonText>
                {createIncomeCategoryMutation.isPending ? 'Сохраняем...' : 'Создать вид дохода'}
              </ButtonText>
            </Button>
          </VStack>
        </BottomSheetScrollView>
      </BottomSheetModal>

      <BottomSheetModal
        ref={iconSheetRef}
        snapPoints={iconSheetSnapPoints}
        stackBehavior="push"
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={{ backgroundColor: '#d1d5db' }}
        backgroundStyle={{ backgroundColor: '#ffffff' }}
      >
        <BottomSheetFlatList
          data={filteredIconOptions}
          keyExtractor={(item) => item.name}
          renderItem={renderIconOption}
          numColumns={ICON_GRID_COLUMNS}
          ListHeaderComponent={iconSheetListHeader}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: 18,
            paddingBottom: 32,
          }}
          columnWrapperStyle={{ paddingHorizontal: 6 }}
          initialNumToRender={24}
          maxToRenderPerBatch={24}
          windowSize={7}
          removeClippedSubviews
        />
      </BottomSheetModal>

      <BottomSheetModal
        ref={colorSheetRef}
        snapPoints={colorSheetSnapPoints}
        stackBehavior="push"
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
                Выбрать цвет
              </Heading>
              <Pressable
                onPress={() => colorSheetRef.current?.dismiss()}
                className="h-10 w-10 items-center justify-center rounded-full bg-background-50"
              >
                <Feather name="x" size={18} color="#111827" />
              </Pressable>
            </Box>

            <ColorPicker
              ref={colorPickerRef}
              value={pendingColor}
              onCompleteJS={({ hex }) => setPendingColor(hex)}
              style={{ width: '100%', gap: 12 }}
            >
              <Preview hideInitialColor />
              <Panel1 style={{ height: 180, borderRadius: 16 }} />
              <HueSlider />
              <InputWidget defaultFormat="HEX" />
            </ColorPicker>

            <Box className="flex-row flex-wrap">
              {incomeCategoryColorOptions.map((color) => {
                const isSelected = pendingColor.toLowerCase() === color.toLowerCase();

                return (
                  <Pressable
                    key={color}
                    onPress={() => {
                      setPendingColor(color);
                      colorPickerRef.current?.setColor(color, 0);
                    }}
                    className="mr-3 mb-3 h-11 w-11 items-center justify-center rounded-full border-2"
                    style={{
                      backgroundColor: color,
                      borderColor: isSelected ? '#111827' : '#ffffff',
                    }}
                  >
                    {isSelected ? <Feather name="check" size={16} color="#ffffff" /> : null}
                  </Pressable>
                );
              })}
            </Box>

            <Button size="lg" action="primary" onPress={handleApplyColor}>
              <ButtonText>Применить цвет</ButtonText>
            </Button>
          </VStack>
        </BottomSheetScrollView>
      </BottomSheetModal>

      <BottomSheetModal
        ref={defaultListSheetRef}
        snapPoints={defaultListSheetSnapPoints}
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
          <VStack space="md">
            <Box className="flex-row items-center justify-between">
              <Heading size="lg" className="text-typography-900">
                Добавить в дефолтный список
              </Heading>
              <Pressable
                onPress={() => defaultListSheetRef.current?.dismiss()}
                className="h-10 w-10 items-center justify-center rounded-full bg-background-50"
              >
                <Feather name="x" size={18} color="#111827" />
              </Pressable>
            </Box>

            {availableCategoriesForDefaultList.length ? (
              availableCategoriesForDefaultList.map((category) => (
                <Pressable
                  key={category.id}
                  onPress={() => handleAddToQuick(category)}
                  className="rounded-2xl border border-outline-200 bg-background-50 px-4 py-4"
                >
                  <Box className="flex-row items-center">
                    <Box
                      className="mr-3 h-11 w-11 items-center justify-center rounded-2xl"
                      style={{ backgroundColor: getIncomeCategoryBackgroundColor(category) }}
                    >
                      <Feather
                        name={resolveIncomeCategoryIcon(category)}
                        size={18}
                        color={getIncomeCategoryColor(category)}
                      />
                    </Box>
                    <Text className="flex-1 text-base text-typography-900">{category.title}</Text>
                    <Feather name="plus" size={18} color="#2563eb" />
                  </Box>
                </Pressable>
              ))
            ) : (
              <Text className="text-sm text-typography-500">
                Все существующие виды доходов уже находятся в дефолтном списке.
              </Text>
            )}
          </VStack>
        </BottomSheetScrollView>
      </BottomSheetModal>
    </SafeAreaView>
  );
}
