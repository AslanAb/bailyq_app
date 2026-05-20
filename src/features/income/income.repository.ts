import { IncomeCategory, IncomeOverview, IncomeSettings } from '@/src/features/income/income.types';
import { supabase } from '@/src/lib/supabase';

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

type TransactionRow = {
  amount: number | string | null;
  category: IncomeCategoryRow | IncomeCategoryRow[] | null;
  category_id: string | null;
  created_at: string | null;
  id: string;
  title: string | null;
  transaction_date: string | null;
  user_id: string;
};

export type CreateIncomeCategoryInput = {
  color: string;
  icon: string;
  title: string;
};

export type UpdateIncomeCategoryInput = CreateIncomeCategoryInput & {
  id: string;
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
  const { data, error } = await supabase
    .from('transactions')
    .select(
      'id, amount, transaction_date, created_at, category_id, title, user_id, category:categories(id, name, slug, icon, color, sort_order, is_active, level, parent_id, user_id)'
    )
    .eq('user_id', user.id)
    .eq('type', 'income')
    .gte('transaction_date', currentMonthStart)
    .order('transaction_date', { ascending: false })
    .order('created_at', { ascending: false })
    .returns<TransactionRow[]>();

  if (error && !isNoDataError(error.message)) {
    throw error;
  }

  const incomes = (data ?? []).map((item) => {
    const joinedCategory = Array.isArray(item.category) ? item.category[0] : item.category;
    const category = joinedCategory ? mapIncomeCategory(joinedCategory) : null;

    return {
      id: item.id,
      amount: toNumber(item.amount),
      categoryId: item.category_id ?? null,
      receivedDate: item.transaction_date ?? item.created_at,
      title: category?.title || item.title?.trim() || 'Доход',
    };
  });

  return {
    incomes,
  };
}

export async function getIncomeSettings(): Promise<IncomeSettings> {
  const user = await getCurrentUser();
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, slug, icon, color, sort_order, is_active, level, parent_id, user_id')
    .eq('user_id', user.id)
    .eq('type', 'income')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true })
    .returns<IncomeCategoryRow[]>();

  if (error && !isNoDataError(error.message)) {
    throw error;
  }

  return {
    categories: (data ?? []).map(mapIncomeCategory),
  };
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

  const { error } = await supabase.rpc('create_income_category', {
    p_name: trimmedTitle,
    p_parent_id: null,
    p_icon: trimmedIcon,
    p_color: trimmedColor,
    p_sort_order: nextSortOrder,
    p_add_to_quick: false,
  });

  if (error) {
    throw error;
  }
}

export async function updateIncomeCategory(input: UpdateIncomeCategoryInput) {
  const trimmedTitle = input.title.trim();
  const trimmedIcon = input.icon.trim().toLowerCase();
  const trimmedColor = input.color.trim();

  const { error } = await supabase.rpc('update_income_category', {
    p_category_id: input.id,
    p_name: trimmedTitle,
    p_parent_id: null,
    p_icon: trimmedIcon,
    p_color: trimmedColor,
    p_sort_order: null,
    p_is_active: null,
  });

  if (error) {
    throw error;
  }
}

export async function archiveIncomeCategory(categoryId: string) {
  const { error } = await supabase.rpc('archive_income_category', {
    p_category_id: categoryId,
  });

  if (error) {
    throw error;
  }
}
