import {
  CreateIncomeTransactionInput,
  IncomeCategory,
  IncomeOverview,
  IncomeSettings,
} from '@/src/features/income/income.types';
import {
  createIncomeTransaction as createIncomeTransactionRecord,
  getScopedIncomeTransactions,
} from '@/src/features/transactions/transactions.repository';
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

export async function getIncomeOverview(periodId?: string): Promise<IncomeOverview> {
  const transactions = await getScopedIncomeTransactions(periodId);

  return {
    incomes: transactions.map((item) => ({
      id: item.id,
      amount: item.amount,
      categoryId: item.categoryId,
      comment: item.comment,
      periodId: item.periodId,
      receivedDate: item.receivedDate,
      title: item.title,
    })),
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

export async function createIncomeTransaction(input: CreateIncomeTransactionInput) {
  return createIncomeTransactionRecord(input);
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
