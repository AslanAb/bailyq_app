import {
  ExpenseCategory,
  ExpensesOverview,
  ExpenseSettings,
  Obligation,
  ObligationType,
  ObligationTypeSettings,
} from '@/src/features/expenses/expenses.types';
import { supabase } from '@/src/lib/supabase';

type CategoryRow = {
  color: string | null;
  icon: string | null;
  id: string;
  is_active: boolean | null;
  level: number | null;
  name: string | null;
  parent_id: string | null;
  slug: string | null;
  sort_order: number | null;
  user_id: string;
};

type ObligationTypeRow = {
  color: string | null;
  created_at: string | null;
  icon: string | null;
  id: string;
  is_active: boolean | null;
  is_system: boolean | null;
  name: string | null;
  sort_order: number | null;
  system_key: string | null;
  updated_at: string | null;
  user_id: string | null;
};

type ObligationRow = {
  comment: string | null;
  created_at: string | null;
  id: string;
  is_active: boolean | null;
  name: string | null;
  obligation_type: ObligationTypeRow | ObligationTypeRow[] | null;
  obligation_type_id: string;
  updated_at: string | null;
  user_id: string;
};

type TransactionRow = {
  amount: number | string | null;
  category: CategoryRow | CategoryRow[] | null;
  category_id: string | null;
  created_at: string | null;
  id: string;
  obligation_id: string | null;
  title: string | null;
  transaction_date: string | null;
  user_id: string;
};

export type CreateExpenseCategoryInput = {
  color: string;
  icon: string;
  title: string;
};

export type UpdateExpenseCategoryInput = CreateExpenseCategoryInput & {
  id: string;
};

export type CreateObligationTypeInput = {
  color: string;
  icon: string;
  name: string;
};

export type UpdateObligationTypeInput = CreateObligationTypeInput & {
  id: string;
};

export type CreateObligationInput = {
  comment: string | null;
  name: string;
  obligationTypeId: string;
};

export type UpdateObligationInput = CreateObligationInput & {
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

function mapExpenseCategory(row: CategoryRow): ExpenseCategory {
  return {
    color: row.color ?? null,
    icon: row.icon ?? null,
    id: row.id,
    isActive: row.is_active ?? true,
    level: row.level ?? 1,
    parentId: row.parent_id ?? null,
    slug: row.slug ?? null,
    categorySortOrder: row.sort_order ?? null,
    title: row.name?.trim() || 'Без названия',
  };
}

function mapObligationType(row: ObligationTypeRow): ObligationType {
  return {
    color: row.color ?? null,
    icon: row.icon ?? null,
    id: row.id,
    isActive: row.is_active ?? true,
    isSystem: row.is_system ?? false,
    name: row.name?.trim() || 'Без названия',
    sortOrder: row.sort_order ?? null,
    systemKey: row.system_key ?? null,
  };
}

function mapObligation(row: ObligationRow): Obligation {
  const joinedType = Array.isArray(row.obligation_type) ? row.obligation_type[0] : row.obligation_type;

  return {
    comment: row.comment ?? null,
    createdAt: row.created_at ?? null,
    id: row.id,
    isActive: row.is_active ?? true,
    name: row.name?.trim() || 'Без названия',
    obligationType: joinedType ? mapObligationType(joinedType) : null,
    obligationTypeId: row.obligation_type_id,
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

export async function getExpensesOverview(): Promise<ExpensesOverview> {
  const user = await getCurrentUser();
  const currentMonthStart = toIsoDate(getMonthStart());

  const [transactionsResponse, obligationsResponse, obligationTypesResponse] = await Promise.all([
    supabase
      .from('transactions')
      .select(
        'id, amount, transaction_date, created_at, category_id, obligation_id, title, user_id, category:categories(id, name, slug, icon, color, sort_order, is_active, level, parent_id, user_id)'
      )
      .eq('user_id', user.id)
      .eq('type', 'expense')
      .gte('transaction_date', currentMonthStart)
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false })
      .returns<TransactionRow[]>(),
    supabase
      .from('obligations')
      .select(
        'id, user_id, obligation_type_id, name, is_active, comment, created_at, updated_at, obligation_type:obligation_types!obligations_obligation_type_id_fkey(id, user_id, name, system_key, icon, color, sort_order, is_active, is_system, created_at, updated_at)'
      )
      .eq('user_id', user.id)
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .returns<ObligationRow[]>(),
    supabase
      .from('obligation_types')
      .select('id, user_id, name, system_key, icon, color, sort_order, is_active, is_system, created_at, updated_at')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .order('name', { ascending: true })
      .returns<ObligationTypeRow[]>(),
  ]);

  if (transactionsResponse.error && !isNoDataError(transactionsResponse.error.message)) {
    throw transactionsResponse.error;
  }

  if (obligationsResponse.error && !isNoDataError(obligationsResponse.error.message)) {
    throw obligationsResponse.error;
  }

  if (obligationTypesResponse.error && !isNoDataError(obligationTypesResponse.error.message)) {
    throw obligationTypesResponse.error;
  }

  const expenses = (transactionsResponse.data ?? []).map((item) => {
    const joinedCategory = Array.isArray(item.category) ? item.category[0] : item.category;
    const category = joinedCategory ? mapExpenseCategory(joinedCategory) : null;

    return {
      amount: toNumber(item.amount),
      categoryId: item.category_id ?? null,
      id: item.id,
      obligationId: item.obligation_id ?? null,
      receivedDate: item.transaction_date ?? item.created_at,
      title: category?.title || item.title?.trim() || 'Расход',
    };
  });

  return {
    expenses,
    obligationTypes: (obligationTypesResponse.data ?? []).map(mapObligationType),
    obligations: (obligationsResponse.data ?? []).map(mapObligation),
  };
}

export async function getExpenseSettings(): Promise<ExpenseSettings> {
  const user = await getCurrentUser();
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, slug, icon, color, sort_order, is_active, level, parent_id, user_id')
    .eq('user_id', user.id)
    .eq('type', 'expense')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true })
    .returns<CategoryRow[]>();

  if (error && !isNoDataError(error.message)) {
    throw error;
  }

  return {
    categories: (data ?? []).map(mapExpenseCategory),
  };
}

export async function getObligationTypeSettings(): Promise<ObligationTypeSettings> {
  const user = await getCurrentUser();
  const { data, error } = await supabase
    .from('obligation_types')
    .select('id, user_id, name, system_key, icon, color, sort_order, is_active, is_system, created_at, updated_at')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true })
    .returns<ObligationTypeRow[]>();

  if (error && !isNoDataError(error.message)) {
    throw error;
  }

  return {
    types: (data ?? []).map(mapObligationType),
  };
}

export async function createExpenseCategory(input: CreateExpenseCategoryInput) {
  const user = await getCurrentUser();
  const trimmedTitle = input.title.trim();
  const trimmedIcon = input.icon.trim().toLowerCase();
  const trimmedColor = input.color.trim();

  const { data: lastCategory, error: lastCategoryError } = await supabase
    .from('categories')
    .select('sort_order')
    .eq('user_id', user.id)
    .eq('type', 'expense')
    .order('sort_order', { ascending: false })
    .limit(1)
    .maybeSingle<{ sort_order: number | null }>();

  if (lastCategoryError && !isNoDataError(lastCategoryError.message)) {
    throw lastCategoryError;
  }

  const nextSortOrder = (lastCategory?.sort_order ?? 0) + 10;
  const { error } = await supabase.from('categories').insert({
    user_id: user.id,
    type: 'expense',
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

export async function updateExpenseCategory(input: UpdateExpenseCategoryInput) {
  const user = await getCurrentUser();
  const trimmedTitle = input.title.trim();
  const trimmedIcon = input.icon.trim().toLowerCase();
  const trimmedColor = input.color.trim();

  const { error } = await supabase
    .from('categories')
    .update({
      color: trimmedColor,
      icon: trimmedIcon,
      name: trimmedTitle,
      updated_at: new Date().toISOString(),
    })
    .eq('id', input.id)
    .eq('user_id', user.id)
    .eq('type', 'expense');

  if (error) {
    throw error;
  }
}

export async function archiveExpenseCategory(categoryId: string) {
  const user = await getCurrentUser();
  const { error } = await supabase
    .from('categories')
    .update({
      is_active: false,
      updated_at: new Date().toISOString(),
    })
    .eq('id', categoryId)
    .eq('user_id', user.id)
    .eq('type', 'expense');

  if (error) {
    throw error;
  }
}

export async function createObligationType(input: CreateObligationTypeInput) {
  const user = await getCurrentUser();
  const trimmedName = input.name.trim();
  const trimmedIcon = input.icon.trim().toLowerCase();
  const trimmedColor = input.color.trim();

  const { data: lastType, error: lastTypeError } = await supabase
    .from('obligation_types')
    .select('sort_order')
    .eq('user_id', user.id)
    .order('sort_order', { ascending: false })
    .limit(1)
    .maybeSingle<{ sort_order: number | null }>();

  if (lastTypeError && !isNoDataError(lastTypeError.message)) {
    throw lastTypeError;
  }

  const nextSortOrder = (lastType?.sort_order ?? 0) + 10;
  const { error } = await supabase.from('obligation_types').insert({
    user_id: user.id,
    name: trimmedName,
    system_key: null,
    icon: trimmedIcon,
    color: trimmedColor,
    sort_order: nextSortOrder,
    is_active: true,
    is_system: false,
  });

  if (error) {
    throw error;
  }
}

export async function updateObligationType(input: UpdateObligationTypeInput) {
  const user = await getCurrentUser();
  const trimmedName = input.name.trim();
  const trimmedIcon = input.icon.trim().toLowerCase();
  const trimmedColor = input.color.trim();

  const { error } = await supabase
    .from('obligation_types')
    .update({
      color: trimmedColor,
      icon: trimmedIcon,
      name: trimmedName,
      updated_at: new Date().toISOString(),
    })
    .eq('id', input.id)
    .eq('user_id', user.id);

  if (error) {
    throw error;
  }
}

export async function archiveObligationType(typeId: string) {
  const user = await getCurrentUser();
  const { error } = await supabase
    .from('obligation_types')
    .update({
      is_active: false,
      updated_at: new Date().toISOString(),
    })
    .eq('id', typeId)
    .eq('user_id', user.id);

  if (error) {
    throw error;
  }
}

export async function createObligation(input: CreateObligationInput) {
  const user = await getCurrentUser();
  const trimmedName = input.name.trim();
  const trimmedComment = input.comment?.trim() || null;

  const { error } = await supabase.from('obligations').insert({
    user_id: user.id,
    obligation_type_id: input.obligationTypeId,
    name: trimmedName,
    comment: trimmedComment,
    is_active: true,
  });

  if (error) {
    throw error;
  }
}

export async function updateObligation(input: UpdateObligationInput) {
  const user = await getCurrentUser();
  const trimmedName = input.name.trim();
  const trimmedComment = input.comment?.trim() || null;

  const { error } = await supabase
    .from('obligations')
    .update({
      comment: trimmedComment,
      name: trimmedName,
      obligation_type_id: input.obligationTypeId,
      updated_at: new Date().toISOString(),
    })
    .eq('id', input.id)
    .eq('user_id', user.id);

  if (error) {
    throw error;
  }
}

export async function archiveObligation(obligationId: string) {
  const user = await getCurrentUser();
  const { error } = await supabase
    .from('obligations')
    .update({
      is_active: false,
      updated_at: new Date().toISOString(),
    })
    .eq('id', obligationId)
    .eq('user_id', user.id);

  if (error) {
    throw error;
  }
}
