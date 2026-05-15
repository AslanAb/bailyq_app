import { IncomeOverview, IncomeSource, IncomeSourceType } from '@/src/features/income/income.types';
import { supabase } from '@/src/lib/supabase';

type SalaryHistoryRow = {
  amount: number | string | null;
  created_at: string | null;
  effective_from_month: string | null;
  payout_day_from: number | null;
  payout_day_to: number | null;
  user_id: string;
};

type IncomeSourceTypeRow = {
  color: string | null;
  id: string;
  icon: string | null;
  is_active: boolean | null;
  slug: string | null;
  sort_order: number | null;
  title: string | null;
};

type IncomeSourceRow = {
  description: string | null;
  id: string;
  is_active: boolean | null;
  title: string | null;
  type_id: string | null;
  user_id: string;
};

type TransactionRow = {
  amount: number | string | null;
  created_at: string | null;
  id: string;
  income_source_id: string | null;
  type: string | null;
  transaction_date: string | null;
  user_id: string;
};

export type CreateIncomeSourceInput = {
  description: string | null;
  title: string;
  typeId: string;
};

export type UpdateIncomeSourceInput = {
  description: string | null;
  id: string;
  isActive: boolean;
  title: string;
  typeId: string;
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

function isSalaryIncomeType(incomeSourceType: IncomeSourceTypeRow | null | undefined) {
  const slug = incomeSourceType?.slug?.trim().toLowerCase();
  const title = incomeSourceType?.title?.trim().toLowerCase();

  return slug === 'salary' || title === 'зарплата' || title === 'salary';
}

function getIncomeSourceLabel(incomeSource: IncomeSourceRow | undefined) {
  return incomeSource?.title?.trim() || 'Дополнительный доход';
}

function mapIncomeSourceType(row: IncomeSourceTypeRow): IncomeSourceType {
  return {
    id: row.id,
    title: row.title?.trim() || 'Без названия',
    slug: row.slug ?? null,
    icon: row.icon ?? null,
    color: row.color ?? null,
    sortOrder: row.sort_order ?? null,
    isActive: row.is_active ?? true,
  };
}

function mapIncomeSource(row: IncomeSourceRow, type: IncomeSourceType | null): IncomeSource {
  return {
    id: row.id,
    title: row.title?.trim() || 'Без названия',
    description: row.description?.trim() || null,
    isActive: row.is_active ?? true,
    typeId: row.type_id ?? null,
    type,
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

  const [salaryResponse, transactionsResponse, incomeSourcesResponse, incomeSourceTypesResponse] = await Promise.all([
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
      .select('id, amount, transaction_date, created_at, income_source_id, type, user_id')
      .eq('user_id', user.id)
      .eq('type', 'income')
      .not('income_source_id', 'is', null)
      .order('transaction_date', { ascending: false })
      .order('created_at', { ascending: false })
      .returns<TransactionRow[]>(),
    supabase
      .from('income_sources')
      .select('id, title, description, is_active, type_id, user_id')
      .eq('user_id', user.id)
      .returns<IncomeSourceRow[]>(),
    supabase
      .from('income_source_types')
      .select('id, title, slug, icon, color, sort_order, is_active')
      .order('sort_order', { ascending: true })
      .order('title', { ascending: true })
      .returns<IncomeSourceTypeRow[]>(),
  ]);

  if (salaryResponse.error && !isNoDataError(salaryResponse.error.message)) {
    throw salaryResponse.error;
  }

  if (transactionsResponse.error && !isNoDataError(transactionsResponse.error.message)) {
    throw transactionsResponse.error;
  }

  if (incomeSourcesResponse.error && !isNoDataError(incomeSourcesResponse.error.message)) {
    throw incomeSourcesResponse.error;
  }

  if (incomeSourceTypesResponse.error && !isNoDataError(incomeSourceTypesResponse.error.message)) {
    throw incomeSourceTypesResponse.error;
  }

  const incomeSourceTypes = (incomeSourceTypesResponse.data ?? []).map(mapIncomeSourceType);
  const incomeSourceTypeById = new Map(incomeSourceTypes.map((item) => [item.id, item]));
  const incomeSources = (incomeSourcesResponse.data ?? []).map((item) =>
    mapIncomeSource(item, item.type_id ? incomeSourceTypeById.get(item.type_id) ?? null : null)
  );
  const incomeSourceById = new Map(incomeSources.map((item) => [item.id, item]));
  const salarySourceIds = new Set(
    incomeSources
      .filter((item) => isSalaryIncomeType(item.typeId ? incomeSourceTypeById.get(item.typeId) : null))
      .map((item) => item.id)
  );

  const salaryTransaction = (transactionsResponse.data ?? []).find(
    (item) =>
      item.income_source_id &&
      salarySourceIds.has(item.income_source_id) &&
      isDateInCurrentMonth(item.transaction_date ?? item.created_at)
  );

  const additionalIncomes = (transactionsResponse.data ?? [])
    .filter((item) => item.income_source_id && !salarySourceIds.has(item.income_source_id))
    .map((item) => ({
      id: item.id,
      amount: toNumber(item.amount),
      receivedDate: item.transaction_date ?? item.created_at,
      title: getIncomeSourceLabel(
        item.income_source_id ? incomeSourceById.get(item.income_source_id) : undefined
      ),
    }));

  return {
    salaryAmount: salaryResponse.data?.amount == null ? null : toNumber(salaryResponse.data.amount),
    salaryLastReceivedDate: salaryTransaction?.transaction_date ?? salaryTransaction?.created_at ?? null,
    salaryPayoutDayFrom: salaryResponse.data?.payout_day_from ?? null,
    salaryPayoutDayTo: salaryResponse.data?.payout_day_to ?? null,
    additionalIncomes,
    incomeSources,
    incomeSourceTypes: incomeSourceTypes.filter((item) => item.isActive),
  };
}

export async function createIncomeSource(input: CreateIncomeSourceInput) {
  const user = await getCurrentUser();

  const { error } = await supabase.from('income_sources').insert({
    user_id: user.id,
    title: input.title.trim(),
    description: input.description,
    type_id: input.typeId,
    is_active: true,
  });

  if (error) {
    throw error;
  }
}

export async function updateIncomeSource(input: UpdateIncomeSourceInput) {
  const user = await getCurrentUser();

  const { error } = await supabase
    .from('income_sources')
    .update({
      title: input.title.trim(),
      description: input.description,
      type_id: input.typeId,
      is_active: input.isActive,
    })
    .eq('id', input.id)
    .eq('user_id', user.id);

  if (error) {
    throw error;
  }
}
