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
  defaultExpenseCategoryIcon,
  defaultObligationTypeIcon,
  expenseColorOptions,
  expenseIconOptions,
  getExpenseEntityBackgroundColor,
  getExpenseEntityColor,
  resolveExpenseCategoryIcon,
  resolveObligationTypeIcon,
} from '@/src/features/expenses/expenses-category-ui';
import {
  useArchiveExpenseCategoryMutation,
  useArchiveObligationTypeMutation,
  useCreateExpenseCategoryMutation,
  useCreateObligationTypeMutation,
  useUpdateExpenseCategoryMutation,
  useUpdateObligationTypeMutation,
} from '@/src/features/expenses/expenses.mutations';
import {
  useExpenseSettingsQuery,
  useObligationTypeSettingsQuery,
} from '@/src/features/expenses/expenses.queries';
import { ExpenseCategory, ObligationType } from '@/src/features/expenses/expenses.types';
import { useScreenRefresh } from '@/src/hooks/use-screen-refresh';
import { showErrorToast, showSuccessToast } from '@/src/lib/toast';
import { ZhanekoColors } from '@/src/theme/colors';
import { SCREEN_HORIZONTAL_PADDING } from '@/src/theme/layout';

const DEFAULT_CATEGORY_COLOR = '#2563EB';

const ICON_GRID_COLUMNS = 3;

type ExpenseCategoryFormValues = {
  color: string;
  icon: string;
  title: string;
};

type ObligationTypeFormValues = {
  color: string;
  icon: string;
  name: string;
};

const expenseCategorySchema: yup.ObjectSchema<ExpenseCategoryFormValues> = yup
  .object({
    title: yup.string().trim().required('Введите название вида расхода.'),
    icon: yup.string().trim().required('Выберите иконку.'),
    color: yup
      .string()
      .trim()
      .required('Выберите цвет.')
      .matches(/^#[0-9a-f]{6}$/i, 'Цвет должен быть в формате HEX, например #2563EB.'),
  })
  .required();

const obligationTypeSchema: yup.ObjectSchema<ObligationTypeFormValues> = yup
  .object({
    name: yup.string().trim().required('Введите название вида обязательного платежа.'),
    icon: yup.string().trim().required('Выберите иконку.'),
    color: yup
      .string()
      .trim()
      .required('Выберите цвет.')
      .matches(/^#[0-9a-f]{6}$/i, 'Цвет должен быть в формате HEX, например #2563EB.'),
  })
  .required();

function ExpenseCategoryCard({
  category,
  onPress,
}: {
  category: ExpenseCategory;
  onPress: () => void;
}) {
  const iconName = resolveExpenseCategoryIcon(category);
  const iconColor = getExpenseEntityColor(category);
  const iconBackgroundColor = getExpenseEntityBackgroundColor(category);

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

function ObligationTypeCard({
  onPress,
  type,
}: {
  onPress: () => void;
  type: ObligationType;
}) {
  const iconName = resolveObligationTypeIcon(type);
  const iconColor = getExpenseEntityColor(type);
  const iconBackgroundColor = getExpenseEntityBackgroundColor(type);

  return (
    <Pressable onPress={onPress} className="mr-4 mb-4 items-center">
      <Box style={{ opacity: type.isActive ? 1 : 0.45, width: 104 }}>
        <Box className="items-center">
          <Box
            className="mb-2 h-16 w-16 items-center justify-center rounded-2xl"
            style={{ backgroundColor: iconBackgroundColor }}
          >
            <Feather name={iconName} size={24} color={iconColor} />
          </Box>
          <Text className="text-center text-sm text-typography-900">{type.name}</Text>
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

function ExpenseCategoryCardSkeleton() {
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

function AddObligationTypeCard({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} className="mr-4 mb-4 items-center">
      <Box style={{ width: 104 }}>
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

function ObligationTypeCardSkeleton() {
  return (
    <Box className="mr-4 mb-4 items-center" style={{ width: 104 }}>
      <Box className="items-center">
        <Box className="mb-2 h-16 w-16 items-center justify-center rounded-2xl border border-outline-200 bg-background-100">
          <Box className="h-6 w-6 rounded-md bg-background-200" />
        </Box>
        <Box className="h-4 w-16 rounded-full bg-background-100" />
        <Box className="mt-1 h-4 w-24 rounded-full bg-background-100" />
      </Box>
    </Box>
  );
}

export default function ExpensesSettingsScreen() {
  const {
    data: categoryData,
    error: categoryError,
    isLoading: isCategoriesLoading,
    isRefetching: isCategoriesRefetching,
    refetch: refetchCategories,
  } = useExpenseSettingsQuery();
  const {
    data: obligationTypeData,
    error: obligationTypeError,
    isLoading: isObligationTypesLoading,
    isRefetching: isObligationTypesRefetching,
    refetch: refetchObligationTypes,
  } = useObligationTypeSettingsQuery();
  const { isRefreshing, onRefresh } = useScreenRefresh(async () => {
    await Promise.all([refetchCategories(), refetchObligationTypes()]);
  });
  const archiveExpenseCategoryMutation = useArchiveExpenseCategoryMutation();
  const archiveObligationTypeMutation = useArchiveObligationTypeMutation();
  const createExpenseCategoryMutation = useCreateExpenseCategoryMutation();
  const updateExpenseCategoryMutation = useUpdateExpenseCategoryMutation();
  const createObligationTypeMutation = useCreateObligationTypeMutation();
  const updateObligationTypeMutation = useUpdateObligationTypeMutation();
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [obligationTypes, setObligationTypes] = useState<ObligationType[]>([]);
  const [editingCategory, setEditingCategory] = useState<ExpenseCategory | null>(null);
  const [editingObligationType, setEditingObligationType] = useState<ObligationType | null>(null);
  const [categoryIconSearchQuery, setCategoryIconSearchQuery] = useState('');
  const [typeIconSearchQuery, setTypeIconSearchQuery] = useState('');
  const [categoryPendingColor, setCategoryPendingColor] = useState(expenseColorOptions[0] ?? DEFAULT_CATEGORY_COLOR);
  const [typePendingColor, setTypePendingColor] = useState(expenseColorOptions[0] ?? DEFAULT_CATEGORY_COLOR);
  const categoryColorPickerRef = useRef<ColorPickerRef>(null);
  const typeColorPickerRef = useRef<ColorPickerRef>(null);
  const categorySheetRef = useRef<AppBottomSheetModalRef>(null);
  const categoryIconSheetRef = useRef<AppBottomSheetModalRef>(null);
  const categoryColorSheetRef = useRef<AppBottomSheetModalRef>(null);
  const typeSheetRef = useRef<AppBottomSheetModalRef>(null);
  const typeIconSheetRef = useRef<AppBottomSheetModalRef>(null);
  const typeColorSheetRef = useRef<AppBottomSheetModalRef>(null);
  const formSheetSnapPoints = useMemo(() => ['82%'], []);
  const iconSheetSnapPoints = useMemo(() => ['86%'], []);
  const colorSheetSnapPoints = useMemo(() => ['88%'], []);
  const filteredCategoryIconOptions = useMemo(() => {
    const query = categoryIconSearchQuery.trim().toLowerCase();

    if (!query) {
      return expenseIconOptions;
    }

    return expenseIconOptions.filter((item) => item.name.includes(query));
  }, [categoryIconSearchQuery]);
  const filteredTypeIconOptions = useMemo(() => {
    const query = typeIconSearchQuery.trim().toLowerCase();

    if (!query) {
      return expenseIconOptions;
    }

    return expenseIconOptions.filter((item) => item.name.includes(query));
  }, [typeIconSearchQuery]);
  const {
    control: categoryControl,
    formState: { errors: categoryErrors },
    handleSubmit: handleCategorySubmit,
    reset: resetCategory,
    setValue: setCategoryValue,
    watch: watchCategory,
  } = useForm<ExpenseCategoryFormValues>({
    defaultValues: {
      title: '',
      icon: defaultExpenseCategoryIcon,
      color: expenseColorOptions[0] ?? DEFAULT_CATEGORY_COLOR,
    },
    resolver: yupResolver(expenseCategorySchema),
    shouldFocusError: true,
  });
  const {
    control: obligationTypeControl,
    formState: { errors: obligationTypeErrors },
    handleSubmit: handleObligationTypeSubmit,
    reset: resetObligationType,
    setValue: setObligationTypeValue,
    watch: watchObligationType,
  } = useForm<ObligationTypeFormValues>({
    defaultValues: {
      name: '',
      icon: defaultObligationTypeIcon,
      color: expenseColorOptions[0] ?? DEFAULT_CATEGORY_COLOR,
    },
    resolver: yupResolver(obligationTypeSchema),
    shouldFocusError: true,
  });
  const selectedCategoryTitle = watchCategory('title');
  const selectedCategoryIcon = watchCategory('icon');
  const selectedCategoryColor = watchCategory('color');
  const selectedObligationTypeName = watchObligationType('name');
  const selectedObligationTypeIcon = watchObligationType('icon');
  const selectedObligationTypeColor = watchObligationType('color');
  const categoryIconSheetListHeader = useMemo(
    () => (
      <VStack space="md" style={{ paddingHorizontal: SCREEN_HORIZONTAL_PADDING, paddingTop: 8, paddingBottom: 16 }}>
        <Box className="flex-row items-center justify-between">
          <Heading size="lg" className="text-typography-900">
            Выбрать иконку
          </Heading>
          <Pressable
            onPress={() => categoryIconSheetRef.current?.dismiss()}
            className="h-10 w-10 items-center justify-center rounded-full bg-background-50"
          >
            <Feather name="x" size={18} color={ZhanekoColors.icon} />
          </Pressable>
        </Box>

        <Input size="lg" variant="outline">
          <InputField
            value={categoryIconSearchQuery}
            onChangeText={setCategoryIconSearchQuery}
            placeholder="Поиск по имени иконки"
            autoCapitalize="none"
            autoCorrect={false}
          />
        </Input>
      </VStack>
    ),
    [categoryIconSearchQuery]
  );
  const typeIconSheetListHeader = useMemo(
    () => (
      <VStack space="md" style={{ paddingHorizontal: SCREEN_HORIZONTAL_PADDING, paddingTop: 8, paddingBottom: 16 }}>
        <Box className="flex-row items-center justify-between">
          <Heading size="lg" className="text-typography-900">
            Выбрать иконку
          </Heading>
          <Pressable
            onPress={() => typeIconSheetRef.current?.dismiss()}
            className="h-10 w-10 items-center justify-center rounded-full bg-background-50"
          >
            <Feather name="x" size={18} color={ZhanekoColors.icon} />
          </Pressable>
        </Box>

        <Input size="lg" variant="outline">
          <InputField
            value={typeIconSearchQuery}
            onChangeText={setTypeIconSearchQuery}
            placeholder="Поиск по имени иконки"
            autoCapitalize="none"
            autoCorrect={false}
          />
        </Input>
      </VStack>
    ),
    [typeIconSearchQuery]
  );

  useEffect(() => {
    if (categoryData) {
      setCategories(categoryData.categories);
    }
  }, [categoryData]);

  useEffect(() => {
    if (obligationTypeData) {
      setObligationTypes(obligationTypeData.types);
    }
  }, [obligationTypeData]);

  useEffect(() => {
    if (categoryError) {
      showErrorToast({
        text1: 'Ошибка',
        text2: categoryError.message,
      });
    }
  }, [categoryError]);

  useEffect(() => {
    if (obligationTypeError) {
      showErrorToast({
        text1: 'Ошибка',
        text2: obligationTypeError.message,
      });
    }
  }, [obligationTypeError]);

  useEffect(() => {
    const mutationError =
      createExpenseCategoryMutation.error ||
      updateExpenseCategoryMutation.error ||
      archiveExpenseCategoryMutation.error;

    if (mutationError) {
      showErrorToast({
        text1: 'Ошибка',
        text2: mutationError.message,
      });
    }
  }, [
    archiveExpenseCategoryMutation.error,
    createExpenseCategoryMutation.error,
    updateExpenseCategoryMutation.error,
  ]);

  useEffect(() => {
    const mutationError =
      createObligationTypeMutation.error ||
      updateObligationTypeMutation.error ||
      archiveObligationTypeMutation.error;

    if (mutationError) {
      showErrorToast({
        text1: 'Ошибка',
        text2: mutationError.message,
      });
    }
  }, [
    archiveObligationTypeMutation.error,
    createObligationTypeMutation.error,
    updateObligationTypeMutation.error,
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
    (category: ExpenseCategory | null = null) => {
      const nextIcon = category?.icon?.trim() || defaultExpenseCategoryIcon;
      const nextColor = category?.color?.trim() || expenseColorOptions[0] || DEFAULT_CATEGORY_COLOR;

      setEditingCategory(category);
      resetCategory({
        title: category?.title ?? '',
        icon: nextIcon,
        color: nextColor,
      });
      setCategoryPendingColor(nextColor);
      setCategoryIconSearchQuery('');
    },
    [resetCategory]
  );

  const resetObligationTypeForm = useCallback(
    (type: ObligationType | null = null) => {
      const nextIcon = type?.icon?.trim() || defaultObligationTypeIcon;
      const nextColor = type?.color?.trim() || expenseColorOptions[0] || DEFAULT_CATEGORY_COLOR;

      setEditingObligationType(type);
      resetObligationType({
        name: type?.name ?? '',
        icon: nextIcon,
        color: nextColor,
      });
      setTypePendingColor(nextColor);
      setTypeIconSearchQuery('');
    },
    [resetObligationType]
  );

  const openCreateCategorySheet = useCallback(() => {
    resetCategoryForm();
    categorySheetRef.current?.present();
  }, [resetCategoryForm]);

  const openEditCategorySheet = useCallback(
    (category: ExpenseCategory) => {
      resetCategoryForm(category);
      categorySheetRef.current?.present();
    },
    [resetCategoryForm]
  );

  const openCreateObligationTypeSheet = useCallback(() => {
    resetObligationTypeForm();
    typeSheetRef.current?.present();
  }, [resetObligationTypeForm]);

  const openEditObligationTypeSheet = useCallback(
    (type: ObligationType) => {
      resetObligationTypeForm(type);
      typeSheetRef.current?.present();
    },
    [resetObligationTypeForm]
  );

  const openCategoryIconSheet = useCallback(() => {
    setCategoryIconSearchQuery('');
    categoryIconSheetRef.current?.present();
  }, []);

  const openCategoryColorSheet = useCallback(() => {
    setCategoryPendingColor(selectedCategoryColor);
    categoryColorSheetRef.current?.present();
  }, [selectedCategoryColor]);

  const openTypeIconSheet = useCallback(() => {
    setTypeIconSearchQuery('');
    typeIconSheetRef.current?.present();
  }, []);

  const openTypeColorSheet = useCallback(() => {
    setTypePendingColor(selectedObligationTypeColor);
    typeColorSheetRef.current?.present();
  }, [selectedObligationTypeColor]);

  useEffect(() => {
    categoryColorPickerRef.current?.setColor(categoryPendingColor, 0);
  }, [categoryPendingColor]);

  useEffect(() => {
    typeColorPickerRef.current?.setColor(typePendingColor, 0);
  }, [typePendingColor]);

  const handleApplyCategoryColor = useCallback(() => {
    setCategoryValue('color', categoryPendingColor, { shouldValidate: true });
    categoryColorSheetRef.current?.dismiss();
  }, [categoryPendingColor, setCategoryValue]);

  const handleApplyTypeColor = useCallback(() => {
    setObligationTypeValue('color', typePendingColor, { shouldValidate: true });
    typeColorSheetRef.current?.dismiss();
  }, [setObligationTypeValue, typePendingColor]);

  const handleSelectCategoryIcon = useCallback(
    (iconName: ComponentProps<typeof Feather>['name']) => {
      setCategoryValue('icon', iconName, { shouldValidate: true });
      categoryIconSheetRef.current?.dismiss();
    },
    [setCategoryValue]
  );

  const handleSelectTypeIcon = useCallback(
    (iconName: ComponentProps<typeof Feather>['name']) => {
      setObligationTypeValue('icon', iconName, { shouldValidate: true });
      typeIconSheetRef.current?.dismiss();
    },
    [setObligationTypeValue]
  );

  const renderCategoryIconOption = useCallback(
    ({
      item,
    }: {
      item: (typeof expenseIconOptions)[number];
    }) => {
      const isSelected = selectedCategoryIcon === item.name;

      return (
        <Box style={{ flex: 1 / ICON_GRID_COLUMNS, paddingHorizontal: 6, marginBottom: 12 }}>
          <Pressable
            onPress={() => handleSelectCategoryIcon(item.name)}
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
    [handleSelectCategoryIcon, selectedCategoryIcon]
  );

  const renderTypeIconOption = useCallback(
    ({
      item,
    }: {
      item: (typeof expenseIconOptions)[number];
    }) => {
      const isSelected = selectedObligationTypeIcon === item.name;

      return (
        <Box style={{ flex: 1 / ICON_GRID_COLUMNS, paddingHorizontal: 6, marginBottom: 12 }}>
          <Pressable
            onPress={() => handleSelectTypeIcon(item.name)}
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
    [handleSelectTypeIcon, selectedObligationTypeIcon]
  );

  const handleSubmitCategory = handleCategorySubmit(
    async (values) => {
      if (editingCategory) {
        await updateExpenseCategoryMutation.mutateAsync({
          id: editingCategory.id,
          title: values.title,
          icon: values.icon,
          color: values.color,
        });
      } else {
        await createExpenseCategoryMutation.mutateAsync({
          title: values.title,
          icon: values.icon,
          color: values.color,
        });
      }

      categorySheetRef.current?.dismiss();
      showSuccessToast({
        text1: 'Готово',
        text2: editingCategory ? 'Вид расхода обновлен.' : 'Новый вид расхода добавлен.',
      });
    },
    () => { }
  );

  const handleSubmitObligationType = handleObligationTypeSubmit(
    async (values) => {
      if (editingObligationType) {
        await updateObligationTypeMutation.mutateAsync({
          id: editingObligationType.id,
          name: values.name,
          icon: values.icon,
          color: values.color,
        });
      } else {
        await createObligationTypeMutation.mutateAsync({
          name: values.name,
          icon: values.icon,
          color: values.color,
        });
      }

      typeSheetRef.current?.dismiss();
      showSuccessToast({
        text1: 'Готово',
        text2: editingObligationType
          ? 'Вид обязательного платежа обновлен.'
          : 'Новый вид обязательного платежа добавлен.',
      });
    },
    () => { }
  );

  const isCategorySubmitting =
    createExpenseCategoryMutation.isPending ||
    updateExpenseCategoryMutation.isPending ||
    archiveExpenseCategoryMutation.isPending;
  const isObligationTypeSubmitting =
    createObligationTypeMutation.isPending ||
    updateObligationTypeMutation.isPending ||
    archiveObligationTypeMutation.isPending;

  const handleArchiveExpenseCategory = useCallback(() => {
    if (!editingCategory) {
      return;
    }

    Alert.alert('Удалить вид расхода?', 'Он останется в базе, но станет неактивным.', [
      {
        style: 'cancel',
        text: 'Отмена',
      },
      {
        style: 'destructive',
        text: 'Удалить',
        onPress: () => {
          void (async () => {
            await archiveExpenseCategoryMutation.mutateAsync(editingCategory.id);
            categorySheetRef.current?.dismiss();
            showSuccessToast({
              text1: 'Готово',
              text2: 'Вид расхода стал неактивным.',
            });
          })();
        },
      },
    ]);
  }, [archiveExpenseCategoryMutation, editingCategory]);

  const handleArchiveObligationType = useCallback(() => {
    if (!editingObligationType) {
      return;
    }

    Alert.alert(
      'Удалить вид обязательного платежа?',
      'Он останется в базе, но станет неактивным.',
      [
        {
          style: 'cancel',
          text: 'Отмена',
        },
        {
          style: 'destructive',
          text: 'Удалить',
          onPress: () => {
            void (async () => {
              await archiveObligationTypeMutation.mutateAsync(editingObligationType.id);
              typeSheetRef.current?.dismiss();
              showSuccessToast({
                text1: 'Готово',
                text2: 'Вид обязательного платежа стал неактивным.',
              });
            })();
          },
        },
      ]
    );
  }, [archiveObligationTypeMutation, editingObligationType]);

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
                Настройки расходов
              </Heading>

              <Box className="h-10 w-10" />
            </Box>

            <Box className="rounded-3xl border border-outline-200 bg-background-50 px-5 py-5">
              <VStack space="md">
                <VStack space="xs">
                  <Heading size="md" className="text-typography-900">
                    Все виды расходов
                  </Heading>
                  {isCategoriesLoading ? (
                    <Box className="h-4 w-40 rounded-full bg-background-100" />
                  ) : (
                    <Text className="text-xs text-typography-500">
                      {isCategoriesRefetching
                        ? 'Обновляем данные...'
                        : `${categories.length} видов расходов доступно.`}
                    </Text>
                  )}
                </VStack>

                <Box className="flex-row flex-wrap">
                  {isCategoriesLoading ? (
                    <>
                      <ExpenseCategoryCardSkeleton />
                      <ExpenseCategoryCardSkeleton />
                      <ExpenseCategoryCardSkeleton />
                      <ExpenseCategoryCardSkeleton />
                    </>
                  ) : (
                    <>
                      {categories.map((category) => (
                        <ExpenseCategoryCard
                          key={category.id}
                          category={category}
                          onPress={() => openEditCategorySheet(category)}
                        />
                      ))}
                      <AddCategoryCard onPress={openCreateCategorySheet} />
                    </>
                  )}
                </Box>
              </VStack>
            </Box>

            <Box className="rounded-3xl border border-outline-200 bg-background-50 px-5 py-5">
              <VStack space="md">
                <VStack space="xs">
                  <Heading size="md" className="text-typography-900">
                    Все виды обязательных платежей
                  </Heading>
                  {isObligationTypesLoading ? (
                    <Box className="h-4 w-52 rounded-full bg-background-100" />
                  ) : (
                    <Text className="text-xs text-typography-500">
                      {isObligationTypesRefetching
                        ? 'Обновляем данные...'
                        : `${obligationTypes.length} типов доступно.`}
                    </Text>
                  )}
                </VStack>

                <Box className="flex-row flex-wrap">
                  {isObligationTypesLoading ? (
                    <>
                      <ObligationTypeCardSkeleton />
                      <ObligationTypeCardSkeleton />
                      <ObligationTypeCardSkeleton />
                      <ObligationTypeCardSkeleton />
                    </>
                  ) : (
                    <>
                      {obligationTypes.map((type) => (
                        <ObligationTypeCard
                          key={type.id}
                          type={type}
                          onPress={() => openEditObligationTypeSheet(type)}
                        />
                      ))}
                      <AddObligationTypeCard onPress={openCreateObligationTypeSheet} />
                    </>
                  )}
                </Box>
              </VStack>
            </Box>
          </VStack>
      </KeyboardAwareScreen>

      <AppBottomSheetModal
        ref={categorySheetRef}
        snapPoints={formSheetSnapPoints}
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
                {editingCategory ? 'Редактировать вид расхода' : 'Новый вид расхода'}
              </Heading>
              <Pressable
                onPress={() => categorySheetRef.current?.dismiss()}
                className="h-10 w-10 items-center justify-center rounded-full bg-background-50"
              >
                <Feather name="x" size={18} color={ZhanekoColors.icon} />
              </Pressable>
            </Box>

            <FormInputField
              control={categoryControl}
              name="title"
              label="Название"
              helperText="Например: Продукты или Такси."
              inputProps={{
                placeholder: 'Введите название',
                returnKeyType: 'done',
              }}
            />

            <VStack space="xs">
              <Text className="text-sm text-typography-500">Иконка</Text>
              <Pressable
                onPress={openCategoryIconSheet}
                className="rounded-2xl border border-outline-200 bg-background-0 px-4 py-4"
              >
                <Box className="flex-row items-center justify-between">
                  <Box className="flex-row items-center">
                    <Box className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-background-100">
                      <Feather
                        name={selectedCategoryIcon as ComponentProps<typeof Feather>['name']}
                        size={18}
                        color={ZhanekoColors.icon}
                      />
                    </Box>
                    <VStack space="xs">
                      <Text className="text-base text-typography-900">Выбрать иконку</Text>
                      <Text className="text-xs text-typography-500">{selectedCategoryIcon}</Text>
                    </VStack>
                  </Box>
                  <Feather name="chevron-right" size={18} color={ZhanekoColors.textMuted} />
                </Box>
              </Pressable>
              {!!categoryErrors.icon?.message && (
                <Text className="text-sm text-error-600">{categoryErrors.icon.message}</Text>
              )}
            </VStack>

            <VStack space="xs">
              <Text className="text-sm text-typography-500">Цвет</Text>
              <Pressable
                onPress={openCategoryColorSheet}
                className="rounded-2xl border border-outline-200 bg-background-0 px-4 py-4"
              >
                <Box className="flex-row items-center justify-between">
                  <Box className="flex-row items-center">
                    <Box
                      className="mr-3 h-10 w-10 rounded-full border border-outline-200"
                      style={{ backgroundColor: selectedCategoryColor }}
                    />
                    <VStack space="xs">
                      <Text className="text-base text-typography-900">Выбрать цвет</Text>
                      <Text className="text-xs text-typography-500">{selectedCategoryColor}</Text>
                    </VStack>
                  </Box>
                  <Feather name="chevron-right" size={18} color={ZhanekoColors.textMuted} />
                </Box>
              </Pressable>
              {!!categoryErrors.color?.message && (
                <Text className="text-sm text-error-600">{categoryErrors.color.message}</Text>
              )}
            </VStack>

            <Box className="rounded-2xl border border-outline-200 bg-background-0 px-4 py-4">
              <Text className="mb-3 text-sm text-typography-500">Предпросмотр</Text>
              <Box className="flex-row items-center">
                <Box
                  className="mr-3 h-12 w-12 items-center justify-center rounded-2xl"
                  style={{
                    backgroundColor: /^#[0-9a-f]{6}$/i.test(selectedCategoryColor)
                      ? `${selectedCategoryColor}1F`
                      : 'rgba(37, 99, 235, 0.12)',
                  }}
                >
                  <Feather
                    name={selectedCategoryIcon as ComponentProps<typeof Feather>['name']}
                    size={20}
                    color={selectedCategoryColor}
                  />
                </Box>
                <Text className="text-base font-medium text-typography-900">
                  {selectedCategoryTitle.trim() || 'Новый вид расхода'}
                </Text>
              </Box>
            </Box>

            <Button
              size="lg"
              action="primary"
              onPress={() => {
                void handleSubmitCategory();
              }}
              disabled={isCategorySubmitting}
            >
              <ButtonText>
                {isCategorySubmitting
                  ? 'Сохраняем...'
                  : editingCategory
                    ? 'Сохранить изменения'
                    : 'Создать вид расхода'}
              </ButtonText>
            </Button>
            {editingCategory ? (
              <Button
                size="lg"
                action="negative"
                variant="outline"
                onPress={handleArchiveExpenseCategory}
                disabled={isCategorySubmitting}
              >
                <ButtonText>Удалить вид расхода</ButtonText>
              </Button>
            ) : null}
          </VStack>
        </BottomSheetScrollView>
      </AppBottomSheetModal>

      <AppBottomSheetModal
        ref={categoryIconSheetRef}
        snapPoints={iconSheetSnapPoints}
        stackBehavior="push"
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={{ backgroundColor: ZhanekoColors.textMuted }}
        backgroundStyle={{ backgroundColor: ZhanekoColors.bottomSheetBg }}
      >
        <BottomSheetFlatList
          data={filteredCategoryIconOptions}
          keyExtractor={(item) => item.name}
          renderItem={renderCategoryIconOption}
          numColumns={ICON_GRID_COLUMNS}
          ListHeaderComponent={categoryIconSheetListHeader}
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
        ref={categoryColorSheetRef}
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
                onPress={() => categoryColorSheetRef.current?.dismiss()}
                className="h-10 w-10 items-center justify-center rounded-full bg-background-50"
              >
                <Feather name="x" size={18} color={ZhanekoColors.icon} />
              </Pressable>
            </Box>

            <ColorPicker
              ref={categoryColorPickerRef}
              value={categoryPendingColor}
              onCompleteJS={({ hex }) => setCategoryPendingColor(hex)}
              style={{ width: '100%', gap: 12 }}
            >
              <Preview hideInitialColor />
              <Panel1 style={{ height: 180, borderRadius: 16 }} />
              <HueSlider />
            </ColorPicker>
            <ColorPickerHexField
              value={categoryPendingColor}
              onChange={setCategoryPendingColor}
              colorPickerRef={categoryColorPickerRef}
            />

            <Box className="flex-row flex-wrap">
              {expenseColorOptions.map((color) => {
                const isSelected = categoryPendingColor.toLowerCase() === color.toLowerCase();

                return (
                  <Pressable
                    key={color}
                    onPress={() => {
                      setCategoryPendingColor(color);
                      categoryColorPickerRef.current?.setColor(color, 0);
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

            <Button size="lg" action="primary" onPress={handleApplyCategoryColor}>
              <ButtonText>Применить цвет</ButtonText>
            </Button>
          </VStack>
        </BottomSheetScrollView>
      </AppBottomSheetModal>

      <AppBottomSheetModal
        ref={typeSheetRef}
        snapPoints={formSheetSnapPoints}
        onDismiss={() => resetObligationTypeForm()}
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
                {editingObligationType ? 'Редактировать тип нагрузки' : 'Новый тип нагрузки'}
              </Heading>
              <Pressable
                onPress={() => typeSheetRef.current?.dismiss()}
                className="h-10 w-10 items-center justify-center rounded-full bg-background-50"
              >
                <Feather name="x" size={18} color={ZhanekoColors.icon} />
              </Pressable>
            </Box>

            <FormInputField
              control={obligationTypeControl}
              name="name"
              label="Название"
              helperText="Например: Кредит, Рассрочка или Подписка."
              inputProps={{
                placeholder: 'Введите название',
                returnKeyType: 'done',
              }}
            />

            <VStack space="xs">
              <Text className="text-sm text-typography-500">Иконка</Text>
              <Pressable
                onPress={openTypeIconSheet}
                className="rounded-2xl border border-outline-200 bg-background-0 px-4 py-4"
              >
                <Box className="flex-row items-center justify-between">
                  <Box className="flex-row items-center">
                    <Box className="mr-3 h-10 w-10 items-center justify-center rounded-xl bg-background-100">
                      <Feather
                        name={selectedObligationTypeIcon as ComponentProps<typeof Feather>['name']}
                        size={18}
                        color={ZhanekoColors.icon}
                      />
                    </Box>
                    <VStack space="xs">
                      <Text className="text-base text-typography-900">Выбрать иконку</Text>
                      <Text className="text-xs text-typography-500">{selectedObligationTypeIcon}</Text>
                    </VStack>
                  </Box>
                  <Feather name="chevron-right" size={18} color={ZhanekoColors.textMuted} />
                </Box>
              </Pressable>
              {!!obligationTypeErrors.icon?.message && (
                <Text className="text-sm text-error-600">{obligationTypeErrors.icon.message}</Text>
              )}
            </VStack>

            <VStack space="xs">
              <Text className="text-sm text-typography-500">Цвет</Text>
              <Pressable
                onPress={openTypeColorSheet}
                className="rounded-2xl border border-outline-200 bg-background-0 px-4 py-4"
              >
                <Box className="flex-row items-center justify-between">
                  <Box className="flex-row items-center">
                    <Box
                      className="mr-3 h-10 w-10 rounded-full border border-outline-200"
                      style={{ backgroundColor: selectedObligationTypeColor }}
                    />
                    <VStack space="xs">
                      <Text className="text-base text-typography-900">Выбрать цвет</Text>
                      <Text className="text-xs text-typography-500">{selectedObligationTypeColor}</Text>
                    </VStack>
                  </Box>
                  <Feather name="chevron-right" size={18} color={ZhanekoColors.textMuted} />
                </Box>
              </Pressable>
              {!!obligationTypeErrors.color?.message && (
                <Text className="text-sm text-error-600">{obligationTypeErrors.color.message}</Text>
              )}
            </VStack>

            <Box className="rounded-2xl border border-outline-200 bg-background-0 px-4 py-4">
              <Text className="mb-3 text-sm text-typography-500">Предпросмотр</Text>
              <Box className="flex-row items-center">
                <Box
                  className="mr-3 h-12 w-12 items-center justify-center rounded-2xl"
                  style={{
                    backgroundColor: /^#[0-9a-f]{6}$/i.test(selectedObligationTypeColor)
                      ? `${selectedObligationTypeColor}1F`
                      : 'rgba(37, 99, 235, 0.12)',
                  }}
                >
                  <Feather
                    name={selectedObligationTypeIcon as ComponentProps<typeof Feather>['name']}
                    size={20}
                    color={selectedObligationTypeColor}
                  />
                </Box>
                <Text className="text-base font-medium text-typography-900">
                  {selectedObligationTypeName.trim() || 'Новый тип нагрузки'}
                </Text>
              </Box>
            </Box>

            <Button
              size="lg"
              action="primary"
              onPress={() => {
                void handleSubmitObligationType();
              }}
              disabled={isObligationTypeSubmitting}
            >
              <ButtonText>
                {isObligationTypeSubmitting
                  ? 'Сохраняем...'
                  : editingObligationType
                    ? 'Сохранить изменения'
                    : 'Создать тип нагрузки'}
              </ButtonText>
            </Button>
            {editingObligationType ? (
              <Button
                size="lg"
                action="negative"
                variant="outline"
                onPress={handleArchiveObligationType}
                disabled={isObligationTypeSubmitting}
              >
                <ButtonText>Удалить вид обязательного платежа</ButtonText>
              </Button>
            ) : null}
          </VStack>
        </BottomSheetScrollView>
      </AppBottomSheetModal>

      <AppBottomSheetModal
        ref={typeIconSheetRef}
        snapPoints={iconSheetSnapPoints}
        stackBehavior="push"
        backdropComponent={renderBackdrop}
        handleIndicatorStyle={{ backgroundColor: ZhanekoColors.textMuted }}
        backgroundStyle={{ backgroundColor: ZhanekoColors.bottomSheetBg }}
      >
        <BottomSheetFlatList
          data={filteredTypeIconOptions}
          keyExtractor={(item) => item.name}
          renderItem={renderTypeIconOption}
          numColumns={ICON_GRID_COLUMNS}
          ListHeaderComponent={typeIconSheetListHeader}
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
        ref={typeColorSheetRef}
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
                onPress={() => typeColorSheetRef.current?.dismiss()}
                className="h-10 w-10 items-center justify-center rounded-full bg-background-50"
              >
                <Feather name="x" size={18} color={ZhanekoColors.icon} />
              </Pressable>
            </Box>

            <ColorPicker
              ref={typeColorPickerRef}
              value={typePendingColor}
              onCompleteJS={({ hex }) => setTypePendingColor(hex)}
              style={{ width: '100%', gap: 12 }}
            >
              <Preview hideInitialColor />
              <Panel1 style={{ height: 180, borderRadius: 16 }} />
              <HueSlider />
            </ColorPicker>
            <ColorPickerHexField
              value={typePendingColor}
              onChange={setTypePendingColor}
              colorPickerRef={typeColorPickerRef}
            />

            <Box className="flex-row flex-wrap">
              {expenseColorOptions.map((color) => {
                const isSelected = typePendingColor.toLowerCase() === color.toLowerCase();

                return (
                  <Pressable
                    key={color}
                    onPress={() => {
                      setTypePendingColor(color);
                      typeColorPickerRef.current?.setColor(color, 0);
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

            <Button size="lg" action="primary" onPress={handleApplyTypeColor}>
              <ButtonText>Применить цвет</ButtonText>
            </Button>
          </VStack>
        </BottomSheetScrollView>
      </AppBottomSheetModal>
    </SafeAreaView>
  );
}
