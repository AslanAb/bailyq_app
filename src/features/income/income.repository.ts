import {
  IncomeCategory,
  IncomeOverview,
  IncomeSettings,
  IncomeSource,
  QuickIncomeCategory,
} from '@/src/features/income/income.types';
import { supabase } from '@/src/lib/supabase';

type SalaryHistoryRow = {
  amount: number | string | null;
  created_at: string | null;
  effective_from_month: string | null;
  payout_day_from: number | null;
  payout_day_to: number | null;
  user_id: string;
};

type IncomeCategoryRow = {
  color: string | null;
  id: string;
  icon: string | null;
  is_active: boolean | null;
  level: number | null;
  name: string | null;
  parent_id: string | null;
  slug: string | null;
  sort_order: number | null;
  user_id: string;
};

type QuickIncomeCategoryRow = {
  category: IncomeCategoryRow | IncomeCategoryRow[] | null;
  category_id: string;
  id: string;
  sort_order: number | null;
  user_id: string;
};

type TransactionRow = {
  amount: number | string | null;
  category_id: string | null;
  created_at: string | null;
  id: string;
  type: string | null;
  transaction_date: string | null;
  user_id: string;
};

export type CreateIncomeCategoryInput = {
  color: string;
  icon: string;
  title: string;
};

function isNoDataError(message: string) {
  const normalizedMessage = message.toLowerCase();

  return (
    normalizedMessage.includes('0 rows') ||
    normalizedMessage.includes('no rows') ||
    normalizedMessage.includes('json object requested') ||
    normalizedMessage.includes('multiple (or no) rows returned')
  );
}

function toNumber(value: number | string | null | undefined) {
  if (typeof value === 'number') {
    return value;
  }

  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  return 0;
}

function getMonthStart(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function toIsoDate(date: Date) {
  return date.toISOString().slice(0, 10);
}

function isDateInCurrentMonth(value: string | null) {
  if (!value) {
    return false;
  }

  const parsedDate = new Date(value);

  if (Number.isNaN(parsedDate.getTime())) {
    return false;
  }

  const now = new Date();

  return (
    parsedDate.getFullYear() === now.getFullYear() &&
    parsedDate.getMonth() === now.getMonth()
  );
}

function isSalaryCategory(category: IncomeCategoryRow | IncomeSource | null | undefined) {
  const slug = category?.slug?.trim().toLowerCase();
  const title = category
    ? 'title' in category
      ? category.title?.trim().toLowerCase()
      : category.name?.trim().toLowerCase()
    : undefined;

  return slug === 'salary' || title === 'зарплата' || title === 'salary';
}

function getIncomeSourceLabel(category: IncomeSource | undefined) {
  return category?.title?.trim() || 'Дополнительный доход';
}

function mapIncomeCategory(row: IncomeCategoryRow): IncomeCategory {
  return {
    id: row.id,
    title: row.name?.trim() || 'Без названия',
    slug: row.slug ?? null,
    icon: row.icon ?? null,
    color: row.color ?? null,
    categorySortOrder: row.sort_order ?? null,
    isActive: row.is_active ?? true,
    level: row.level ?? 1,
    parentId: row.parent_id ?? null,
  };
}

function mapQuickIncomeCategory(
  row: QuickIncomeCategoryRow,
  categoriesById: Map<string, IncomeCategory>
): QuickIncomeCategory | null {
  const joinedCategory = Array.isArray(row.category) ? row.category[0] : row.category;
  const category = joinedCategory
    ? mapIncomeCategory(joinedCategory)
    : categoriesById.get(row.category_id) ?? null;

  if (!category) {
    return null;
  }

  return {
    ...category,
    quickEntryId: row.id,
    quickSortOrder: row.sort_order ?? null,
  };
}

async function getCurrentUser() {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error) {
    throw error;
  }

  if (!user) {
    throw new Error('Пользователь не авторизован.');
  }

  return user;
}

export async function getIncomeOverview(): Promise<IncomeOverview> {
  const user = await getCurrentUser();
  const currentMonthStart = toIsoDate(getMonthStart());

  const [salaryResponse, transactionsResponse, incomeCategoriesResponse] = await Promise.all([
    supabase
      .from('salary_history')
      .select('amount, effective_from_month, payout_day_from, payout_day_to, created_at, user_id')
      .eq('user_id', user.id)
      .lte('effective_from_month', currentMonthStart)
      .order('effective_from_month', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle<SalaryHistoryRow>(),
    supabase
      .from('transactions')
      .select('id, amount, transaction_date, created_at, category_id, type, user_id')
      .eq('user_id', user.id)
      .eq('type', 'income')
      .not('category_id', 'is', null)
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false })
      .returns<TransactionRow[]>(),
    supabase
      .from('categories')
      .select('id, name, slug, icon, color, sort_order, is_active, level, parent_id, user_id')
      .eq('user_id', user.id)
      .eq('type', 'income')
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true })
      .returns<IncomeCategoryRow[]>(),
  ]);

  if (salaryResponse.error && !isNoDataError(salaryResponse.error.message)) {
    throw salaryResponse.error;
  }

  if (transactionsResponse.error && !isNoDataError(transactionsResponse.error.message)) {
    throw transactionsResponse.error;
  }

  if (incomeCategoriesResponse.error && !isNoDataError(incomeCategoriesResponse.error.message)) {
    throw incomeCategoriesResponse.error;
  }

  const incomeCategories = (incomeCategoriesResponse.data ?? []).map(mapIncomeCategory);
  const incomeSources = incomeCategories.filter((item) => item.parentId == null);
  const incomeCategoryById = new Map(incomeCategories.map((item) => [item.id, item]));
  const salaryCategoryIds = new Set(
    incomeCategories.filter((item) => isSalaryCategory(item)).map((item) => item.id)
  );

  const salaryTransaction = (transactionsResponse.data ?? []).find(
    (item) =>
      item.category_id &&
      salaryCategoryIds.has(item.category_id) &&
      isDateInCurrentMonth(item.transaction_date ?? item.created_at)
  );

  const additionalIncomes = (transactionsResponse.data ?? [])
    .filter((item) => item.category_id && !salaryCategoryIds.has(item.category_id))
    .map((item) => ({
      id: item.id,
      amount: toNumber(item.amount),
      categoryId: item.category_id ?? null,
      receivedDate: item.transaction_date ?? item.created_at,
      title: getIncomeSourceLabel(
        item.category_id ? incomeCategoryById.get(item.category_id) : undefined
      ),
    }));

  return {
    salaryAmount: salaryResponse.data?.amount == null ? null : toNumber(salaryResponse.data.amount),
    salaryLastReceivedDate: salaryTransaction?.transaction_date ?? salaryTransaction?.created_at ?? null,
    salaryPayoutDayFrom: salaryResponse.data?.payout_day_from ?? null,
    salaryPayoutDayTo: salaryResponse.data?.payout_day_to ?? null,
    additionalIncomes,
    incomeSources,
  };
}

export async function getIncomeSettings(): Promise<IncomeSettings> {
  const user = await getCurrentUser();

  const [categoriesResponse, quickCategoriesResponse] = await Promise.all([
    supabase
      .from('categories')
      .select('id, name, slug, icon, color, sort_order, is_active, level, parent_id, user_id')
      .eq('user_id', user.id)
      .eq('type', 'income')
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true })
      .returns<IncomeCategoryRow[]>(),
    supabase
      .from('user_quick_categories')
      .select(
        'id, user_id, category_id, sort_order, category:categories!user_quick_categories_category_id_fkey(id, name, slug, icon, color, sort_order, is_active, level, parent_id, user_id)'
      )
      .eq('user_id', user.id)
      .order('sort_order', { ascending: true })
      .returns<QuickIncomeCategoryRow[]>(),
  ]);

  if (categoriesResponse.error && !isNoDataError(categoriesResponse.error.message)) {
    throw categoriesResponse.error;
  }

  if (quickCategoriesResponse.error && !isNoDataError(quickCategoriesResponse.error.message)) {
    throw quickCategoriesResponse.error;
  }

  const categories = (categoriesResponse.data ?? [])
    .map(mapIncomeCategory)
    .filter((item) => item.parentId == null);
  const categoriesById = new Map(categories.map((item) => [item.id, item]));
  const quickCategories = (quickCategoriesResponse.data ?? [])
    .map((item) => mapQuickIncomeCategory(item, categoriesById))
    .filter((item): item is QuickIncomeCategory => !!item)
    .sort((left, right) => (left.quickSortOrder ?? 0) - (right.quickSortOrder ?? 0));

  return {
    categories,
    quickCategories,
  };
}

export async function saveQuickIncomeCategories(categoryIds: string[]) {
  const user = await getCurrentUser();

  const { error: deleteError } = await supabase
    .from('user_quick_categories')
    .delete()
    .eq('user_id', user.id);

  if (deleteError) {
    throw deleteError;
  }

  if (!categoryIds.length) {
    return;
  }

  const rows = categoryIds.map((categoryId, index) => ({
    user_id: user.id,
    category_id: categoryId,
    sort_order: (index + 1) * 10,
  }));

  const { error: insertError } = await supabase.from('user_quick_categories').insert(rows);

  if (insertError) {
    throw insertError;
  }
}

export async function createIncomeCategory(input: CreateIncomeCategoryInput) {
  const user = await getCurrentUser();
  const trimmedTitle = input.title.trim();
  const trimmedIcon = input.icon.trim().toLowerCase();
  const trimmedColor = input.color.trim();

  const { data: lastCategory, error: lastCategoryError } = await supabase
    .from('categories')
    .select('sort_order')
    .eq('user_id', user.id)
    .eq('type', 'income')
    .order('sort_order', { ascending: false })
    .limit(1)
    .maybeSingle<{ sort_order: number | null }>();

  if (lastCategoryError && !isNoDataError(lastCategoryError.message)) {
    throw lastCategoryError;
  }

  const nextSortOrder = (lastCategory?.sort_order ?? 0) + 10;

  const { error } = await supabase.from('categories').insert({
    user_id: user.id,
    type: 'income',
    name: trimmedTitle,
    slug: null,
    parent_id: null,
    level: 1,
    icon: trimmedIcon,
    color: trimmedColor,
    sort_order: nextSortOrder,
    is_active: true,
  });

  if (error) {
    throw error;
  }
}
