import Feather from '@expo/vector-icons/Feather';
import {
  BottomSheetBackdrop,
  BottomSheetFlatList,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { yupResolver } from '@hookform/resolvers/yup';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Alert, Platform, Pressable, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ColorPicker, {
  HueSlider,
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
import { AppBottomSheetModal, type AppBottomSheetModalRef } from '@/src/components/app-bottom-sheet-modal';
import { ColorPickerHexField } from '@/src/components/color-picker-hex-field';
import { FormInputField } from '@/src/components/form-input-field';
import { KeyboardAwareScreen } from '@/src/components/keyboard-aware-screen';
import {
  defaultIncomeCategoryIcon,
  getIncomeCategoryBackgroundColor,
  getIncomeCategoryColor,
  incomeCategoryColorOptions,
  incomeCategoryIconOptions,
  resolveIncomeCategoryIcon,
} from '@/src/features/income/income-category-ui';
import {
  useArchiveIncomeCategoryMutation,
  useCreateIncomeCategoryMutation,
  useUpdateIncomeCategoryMutation,
} from '@/src/features/income/income.mutations';
import { useIncomeSettingsQuery } from '@/src/features/income/income.queries';
import { IncomeCategory } from '@/src/features/income/income.types';
import { useScreenRefresh } from '@/src/hooks/use-screen-refresh';
import { showErrorToast, showSuccessToast } from '@/src/lib/toast';
import { ZhanekoColors } from '@/src/theme/colors';
import { SCREEN_HORIZONTAL_PADDING } from '@/src/theme/layout';

const DEFAULT_CATEGORY_COLOR = '#2563EB';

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

function IncomeCategoryCard({
  category,
  onPress,
}: {
  category: IncomeCategory;
  onPress: () => void;
}) {
  const iconName = resolveIncomeCategoryIcon(category);
  const iconColor = getIncomeCategoryColor(category);
  const iconBackgroundColor = getIncomeCategoryBackgroundColor(category);

  return (
    <Pressable onPress={onPress} className="mr-4 mb-4 items-center">
      <Box style={{ opacity: category.isActive ? 1 : 0.45, width: 92 }}>
        <Box className="items-center">
          <Box
            className="mb-2 h-16 w-16 items-center justify-center rounded-2xl"
            style={{ backgroundColor: iconBackgroundColor }}
          >
            <Feather name={iconName} size={24} color={iconColor} />
          </Box>
          <Text className="text-center text-sm text-typography-900">{category.title}</Text>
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
            <Feather name="plus" size={24} color={ZhanekoColors.icon} />
          </Box>
          <Text className="text-center text-sm text-primary-700">Добавить</Text>
        </Box>
      </Box>
    </Pressable>
  );
}

function IncomeCategoryCardSkeleton() {
  return (
    <Box className="mr-4 mb-4 items-center" style={{ width: 92 }}>
      <Box className="items-center">
        <Box className="mb-2 h-16 w-16 items-center justify-center rounded-2xl border border-outline-200 bg-background-100">
          <Box className="h-6 w-6 rounded-md bg-background-200" />
        </Box>
        <Box className="h-4 w-16 rounded-full bg-background-100" />
        <Box className="mt-1 h-4 w-20 rounded-full bg-background-100" />
      </Box>
    </Box>
  );
}

export default function IncomeSettingsScreen() {
  const { data, error, isLoading, isRefetching, refetch } = useIncomeSettingsQuery();
  const archiveIncomeCategoryMutation = useArchiveIncomeCategoryMutation();
  const createIncomeCategoryMutation = useCreateIncomeCategoryMutation();
  const updateIncomeCategoryMutation = useUpdateIncomeCategoryMutation();
  const [categories, setCategories] = useState<IncomeCategory[]>([]);
  const [editingCategory, setEditingCategory] = useState<IncomeCategory | null>(null);
  const [iconSearchQuery, setIconSearchQuery] = useState('');
  const [pendingColor, setPendingColor] = useState(incomeCategoryColorOptions[0] ?? DEFAULT_CATEGORY_COLOR);
  const colorPickerRef = useRef<ColorPickerRef>(null);
  const createSheetRef = useRef<AppBottomSheetModalRef>(null);
  const iconSheetRef = useRef<AppBottomSheetModalRef>(null);
  const colorSheetRef = useRef<AppBottomSheetModalRef>(null);
  const createSheetSnapPoints = useMemo(() => ['82%'], []);
  const iconSheetSnapPoints = useMemo(() => ['86%'], []);
  const colorSheetSnapPoints = useMemo(() => ['88%'], []);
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
      color: incomeCategoryColorOptions[0] ?? DEFAULT_CATEGORY_COLOR,
    },
    resolver: yupResolver(incomeCategorySchema),
    shouldFocusError: true,
  });
  const selectedTitle = watch('title');
  const selectedIcon = watch('icon');
  const selectedColor = watch('color');
  const { isRefreshing, onRefresh } = useScreenRefresh(async () => {
    await refetch();
  });
  const iconSheetListHeader = useMemo(
    () => (
      <VStack space="md" style={{ paddingHorizontal: SCREEN_HORIZONTAL_PADDING, paddingTop: 8, paddingBottom: 16 }}>
        <Box className="flex-row items-center justify-between">
          <Heading size="lg" className="text-typography-900">
            Выбрать иконку
          </Heading>
          <Pressable
            onPress={() => iconSheetRef.current?.dismiss()}
            className="h-10 w-10 items-center justify-center rounded-full bg-background-50"
          >
            <Feather name="x" size={18} color={ZhanekoColors.icon} />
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
    }
  }, [data]);

  useEffect(() => {
    if (error) {
      showErrorToast({
        text1: 'Ошибка',
        text2: error.message,
      });
    }
  }, [error]);

  useEffect(() => {
    const mutationError =
      createIncomeCategoryMutation.error ||
      updateIncomeCategoryMutation.error ||
      archiveIncomeCategoryMutation.error;

    if (mutationError) {
      showErrorToast({
        text1: 'Ошибка',
        text2: mutationError.message,
      });
    }
  }, [
    archiveIncomeCategoryMutation.error,
    createIncomeCategoryMutation.error,
    updateIncomeCategoryMutation.error,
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

  const resetCategoryForm = useCallback(
    (category: IncomeCategory | null = null) => {
      const nextIcon = category?.icon?.trim() || defaultIncomeCategoryIcon;
      const nextColor = category?.color?.trim() || incomeCategoryColorOptions[0] || DEFAULT_CATEGORY_COLOR;

      setEditingCategory(category);
      reset({
        title: category?.title ?? '',
        icon: nextIcon,
        color: nextColor,
      });
      setPendingColor(nextColor);
      setIconSearchQuery('');
    },
    [reset]
  );

  const openCreateSheet = useCallback(() => {
    resetCategoryForm();
    createSheetRef.current?.present();
  }, [resetCategoryForm]);

  const openEditSheet = useCallback(
    (category: IncomeCategory) => {
      resetCategoryForm(category);
      createSheetRef.current?.present();
    },
    [resetCategoryForm]
  );

  const openIconSheet = useCallback(() => {
    setIconSearchQuery('');
    iconSheetRef.current?.present();
  }, []);

  const openColorSheet = useCallback(() => {
    setPendingColor(selectedColor);
    colorSheetRef.current?.present();
  }, [selectedColor]);

  useEffect(() => {
    colorPickerRef.current?.setColor(pendingColor, 0);
  }, [pendingColor]);

  const handleApplyColor = useCallback(() => {
    setValue('color', pendingColor, { shouldValidate: true });
    colorSheetRef.current?.dismiss();
  }, [pendingColor, setValue]);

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
              borderColor: isSelected ? ZhanekoColors.text : ZhanekoColors.inputBorder,
              backgroundColor: isSelected ? ZhanekoColors.segmentSelectedBg : 'transparent',
            }}
          >
            <VStack space="xs" className="items-center">
              <Feather name={item.name} size={18} color={ZhanekoColors.icon} />
              <Text className="text-center text-[11px] text-typography-900">{item.name}</Text>
            </VStack>
          </Pressable>
        </Box>
      );
    },
    [handleSelectIcon, selectedIcon]
  );

  const handleSubmitCategory = handleSubmit(
    async (values) => {
      if (editingCategory) {
        await updateIncomeCategoryMutation.mutateAsync({
          id: editingCategory.id,
          title: values.title,
          icon: values.icon,
          color: values.color,
        });
      } else {
        await createIncomeCategoryMutation.mutateAsync({
          title: values.title,
          icon: values.icon,
          color: values.color,
        });
      }

      createSheetRef.current?.dismiss();
      showSuccessToast({
        text1: 'Готово',
        text2: editingCategory ? 'Вид дохода обновлен.' : 'Новый вид дохода добавлен.',
      });
    },
    () => { }
  );

  const isSubmitting =
    createIncomeCategoryMutation.isPending ||
    updateIncomeCategoryMutation.isPending ||
    archiveIncomeCategoryMutation.isPending;

  const handleArchiveIncomeCategory = useCallback(() => {
    if (!editingCategory) {
      return;
    }

    Alert.alert('Удалить вид дохода?', 'Он останется в базе, но станет неактивным.', [
      {
        style: 'cancel',
        text: 'Отмена',
      },
      {
        style: 'destructive',
        text: 'Удалить',
        onPress: () => {
          void (async () => {
            await archiveIncomeCategoryMutation.mutateAsync(editingCategory.id);
            createSheetRef.current?.dismiss();
            showSuccessToast({
              text1: 'Готово',
              text2: 'Вид дохода стал неактивным.',
            });
          })();
        },
      },
    ]);
  }, [archiveIncomeCategoryMutation, editingCategory]);

  return (
    <SafeAreaView className="flex-1 bg-background-0">
      <KeyboardAwareScreen
        className="flex-1"
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: SCREEN_HORIZONTAL_PADDING,
          paddingTop: 24,
          paddingBottom: 96,
        }}
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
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
            <Box className="flex-row items-center justify-between">
              <Pressable onPress={() => router.back()} className="h-10 w-10 items-center justify-center">
                <Feather name="arrow-left" size={20} color={ZhanekoColors.icon} />
              </Pressable>

              <Heading size="lg" className="text-typography-900">
                Виды доходов
              </Heading>

              <Box className="h-10 w-10" />
            </Box>

            <Box className="rounded-3xl border border-outline-200 bg-background-50 px-5 py-5">
              <VStack space="md">
                <VStack space="xs">
                  <Heading size="md" className="text-typography-900">
                    Все виды доходов
                  </Heading>
                  {isLoading ? (
                    <Box className="h-4 w-40 rounded-full bg-background-100" />
                  ) : (
                    <Text className="text-xs text-typography-500">
                      {isRefetching ? 'Обновляем данные...' : `${categories.length} видов доходов доступно.`}
                    </Text>
                  )}
                </VStack>

                <Box className="flex-row flex-wrap">
                  {isLoading ? (
                    <>
                      <IncomeCategoryCardSkeleton />
                      <IncomeCategoryCardSkeleton />
                      <IncomeCategoryCardSkeleton />
                      <IncomeCategoryCardSkeleton />
                    </>
                  ) : (
                    <>
                      {categories.map((category) => (
                        <IncomeCategoryCard
                          key={category.id}
                          category={category}
                          onPress={() => openEditSheet(category)}
                        />
                      ))}
                      <AddCategoryCard onPress={openCreateSheet} />
                    </>
                  )}
                </Box>
              </VStack>
            </Box>
          </VStack>
      </KeyboardAwareScreen>

      <AppBottomSheetModal
        ref={createSheetRef}
        snapPoints={createSheetSnapPoints}
        onDismiss={() => resetCategoryForm()}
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
                {editingCategory ? 'Редактировать вид дохода' : 'Новый вид дохода'}
              </Heading>
              <Pressable
                onPress={() => createSheetRef.current?.dismiss()}
                className="h-10 w-10 items-center justify-center rounded-full bg-background-50"
              >
                <Feather name="x" size={18} color={ZhanekoColors.icon} />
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
                        color={ZhanekoColors.icon}
                      />
                    </Box>
                    <VStack space="xs">
                      <Text className="text-base text-typography-900">Выбрать иконку</Text>
                      <Text className="text-xs text-typography-500">{selectedIcon}</Text>
                    </VStack>
                  </Box>
                  <Feather name="chevron-right" size={18} color={ZhanekoColors.textMuted} />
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
                  <Feather name="chevron-right" size={18} color={ZhanekoColors.textMuted} />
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
                void handleSubmitCategory();
              }}
              disabled={isSubmitting}
            >
              <ButtonText>
                {isSubmitting
                  ? 'Сохраняем...'
                  : editingCategory
                    ? 'Сохранить изменения'
                    : 'Создать вид дохода'}
              </ButtonText>
            </Button>
            {editingCategory ? (
              <Button
                size="lg"
                action="negative"
                variant="outline"
                onPress={handleArchiveIncomeCategory}
                disabled={isSubmitting}
              >
                <ButtonText>Удалить вид дохода</ButtonText>
              </Button>
            ) : null}
          </VStack>
        </BottomSheetScrollView>
      </AppBottomSheetModal>

      <AppBottomSheetModal
        ref={iconSheetRef}
        snapPoints={iconSheetSnapPoints}
        stackBehavior="push"
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={{ backgroundColor: ZhanekoColors.textMuted }}
        backgroundStyle={{ backgroundColor: ZhanekoColors.bottomSheetBg }}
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
      </AppBottomSheetModal>

      <AppBottomSheetModal
        ref={colorSheetRef}
        snapPoints={colorSheetSnapPoints}
        stackBehavior="push"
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
                Выбрать цвет
              </Heading>
              <Pressable
                onPress={() => colorSheetRef.current?.dismiss()}
                className="h-10 w-10 items-center justify-center rounded-full bg-background-50"
              >
                <Feather name="x" size={18} color={ZhanekoColors.icon} />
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
            </ColorPicker>
            <ColorPickerHexField
              value={pendingColor}
              onChange={setPendingColor}
              colorPickerRef={colorPickerRef}
            />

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
                      borderColor: isSelected ? ZhanekoColors.text : ZhanekoColors.surface,
                    }}
                  >
                    {isSelected ? <Feather name="check" size={16} color={ZhanekoColors.text} /> : null}
                  </Pressable>
                );
              })}
            </Box>

            <Button size="lg" action="primary" onPress={handleApplyColor}>
              <ButtonText>Применить цвет</ButtonText>
            </Button>
          </VStack>
        </BottomSheetScrollView>
      </AppBottomSheetModal>
    </SafeAreaView>
  );
}
