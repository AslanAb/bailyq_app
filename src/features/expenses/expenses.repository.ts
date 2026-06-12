import {
  AdjustSavingsGoalAmountInput,
  CreatePiggyBankMovementInput,
  CreateSavingsGoalInput,
  ExpenseCategory,
  ExpensesOverview,
  ExpenseSettings,
  Obligation,
  ObligationPeriodPlan,
  ObligationType,
  ObligationTypeSettings,
  PiggyBankMovement,
  PiggyBankOverview,
  SaveObligationPeriodPlansInput,
  SavingsGoal,
  UpdateSavingsGoalInput,
} from '@/src/features/expenses/expenses.types';
import { getActiveReportingPeriod } from '@/src/features/reporting-period/reporting-period.repository';
import { getScopedExpenseTransactions } from '@/src/features/transactions/transactions.repository';
import { getAuthedUser } from '@/src/lib/authed-user';
import { formatCurrency } from '@/src/lib/formatters';
import { isValidPeriodId } from '@/src/lib/period-id';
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

type CategoryIdentityRow = {
  id: string;
  is_active: boolean | null;
  name: string | null;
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

type ObligationTypeIdentityRow = {
  id: string;
  is_active: boolean | null;
  name: string | null;
};

type ObligationIdentityRow = {
  comment: string | null;
  id: string;
  is_active: boolean | null;
  name: string | null;
  obligation_type_id: string;
};

type ReportingPeriodRow = {
  end_date: string | null;
  id: string;
  start_date: string;
  status: string | null;
  title: string;
};

type ObligationPeriodAmountRow = {
  amount: number | string | null;
  obligation_id: string;
  period_id: string;
};

type PeriodPaymentAmountRow = {
  amount: number | string | null;
  period_id: string;
};

type ReportingPeriodTitleRow = {
  id: string;
  title: string;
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

type PiggyBankMovementRow = {
  amount: number | string | null;
  created_at: string | null;
  id: string;
  movement_type: string | null;
  period_id: string;
};

type SavingsGoalRow = {
  created_at: string | null;
  id: string;
  is_active: boolean | null;
  name: string | null;
  saved_amount: number | string | null;
  target_amount: number | string | null;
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

export type {
  CreatePiggyBankMovementInput,
  CreateSavingsGoalInput,
  SaveObligationPeriodPlansInput,
  UpdateSavingsGoalInput,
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

function mapSavingsGoal(row: SavingsGoalRow): SavingsGoal {
  const targetAmount = toNumber(row.target_amount);
  const savedAmount = toNumber(row.saved_amount);

  return {
    createdAt: row.created_at ?? null,
    id: row.id,
    isActive: row.is_active ?? true,
    name: row.name?.trim() || 'Без названия',
    remainingAmount: Math.max(targetAmount - savedAmount, 0),
    savedAmount,
    targetAmount,
  };
}

function mapPiggyBankMovement(row: PiggyBankMovementRow): PiggyBankMovement {
  return {
    amount: toNumber(row.amount),
    createdAt: row.created_at ?? null,
    id: row.id,
    movementType: row.movement_type === 'withdrawal' ? 'withdrawal' : 'deposit',
    periodId: row.period_id,
  };
}

function buildPiggyBankOverview(
  movements: PiggyBankMovementRow[],
  activePeriodId: string | null
): PiggyBankOverview {
  let balance = 0;
  let periodDepositsTotal = 0;
  let periodWithdrawalsTotal = 0;

  for (const row of movements) {
    const amount = toNumber(row.amount);
    const isDeposit = row.movement_type === 'deposit';

    balance += isDeposit ? amount : -amount;

    if (activePeriodId && row.period_id === activePeriodId) {
      if (isDeposit) {
        periodDepositsTotal += amount;
      } else {
        periodWithdrawalsTotal += amount;
      }
    }
  }

  const recentMovements = movements
    .filter((row) => !activePeriodId || row.period_id === activePeriodId)
    .slice(0, 5)
    .map(mapPiggyBankMovement);

  return {
    balance: Math.max(balance, 0),
    periodDepositsTotal,
    periodWithdrawalsTotal,
    recentMovements,
  };
}

function mapObligation(
  row: ObligationRow,
  currentPeriodAmount: number | null = null
): Obligation {
  const joinedType = Array.isArray(row.obligation_type) ? row.obligation_type[0] : row.obligation_type;

  return {
    comment: row.comment ?? null,
    createdAt: row.created_at ?? null,
    currentPeriodAmount,
    id: row.id,
    isActive: row.is_active ?? true,
    name: row.name?.trim() || 'Без названия',
    obligationType: joinedType ? mapObligationType(joinedType) : null,
    obligationTypeId: row.obligation_type_id,
  };
}

async function getObligationPeriodAmounts(
  userId: string,
  periodId: string | null,
  obligationIds: string[]
) {
  if (!periodId || !obligationIds.length) {
    return new Map<string, number>();
  }

  const { data, error } = await supabase
    .from('obligation_period_amounts')
    .select('obligation_id, amount')
    .eq('user_id', userId)
    .eq('period_id', periodId)
    .in('obligation_id', obligationIds)
    .returns<ObligationPeriodAmountRow[]>();

  if (error && !isNoDataError(error.message)) {
    throw error;
  }

  return new Map((data ?? []).map((item) => [item.obligation_id, toNumber(item.amount)]));
}

export async function getExpensesOverview(periodId?: string): Promise<ExpensesOverview> {
  const user = await getAuthedUser();

  const [resolvedPeriodId, obligationsResponse, obligationTypesResponse] = await Promise.all([
    periodId
      ? Promise.resolve(periodId)
      : getActiveReportingPeriod().then((period) => period?.id ?? null),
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

  if (obligationsResponse.error && !isNoDataError(obligationsResponse.error.message)) {
    throw obligationsResponse.error;
  }

  if (obligationTypesResponse.error && !isNoDataError(obligationTypesResponse.error.message)) {
    throw obligationTypesResponse.error;
  }

  const obligationRows = obligationsResponse.data ?? [];
  const scopePeriodId = periodId ?? resolvedPeriodId;
  const activePeriodId = periodId
    ? await getActiveReportingPeriod().then((period) => period?.id ?? null)
    : resolvedPeriodId;

  const [expenseTransactions, activePeriodAmountsByObligationId] = await Promise.all([
      scopePeriodId
        ? getScopedExpenseTransactions(scopePeriodId, user.id)
        : Promise.resolve([]),
      getObligationPeriodAmounts(
        user.id,
        resolvedPeriodId,
        obligationRows.map((item) => item.id)
      ),
    ]);

  const expenses = expenseTransactions.map((item) => ({
    amount: item.amount,
    categoryId: item.categoryId,
    comment: item.comment,
    id: item.id,
    obligationId: item.obligationId,
    obligationName: item.obligationName,
    periodId: item.periodId,
    receivedDate: item.receivedDate,
    title: item.title,
  }));

  return {
    expenses,
    obligationTypes: (obligationTypesResponse.data ?? []).map(mapObligationType),
    obligations: obligationRows.map((item) =>
      mapObligation(item, activePeriodAmountsByObligationId.get(item.id) ?? null)
    ),
  };
}

export async function listSavingsGoals(): Promise<SavingsGoal[]> {
  const user = await getAuthedUser();
  const { data, error } = await supabase
    .from('savings_goals')
    .select('id, name, target_amount, saved_amount, is_active, created_at')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .returns<SavingsGoalRow[]>();

  if (error && !isNoDataError(error.message)) {
    throw error;
  }

  return (data ?? []).map(mapSavingsGoal);
}

export async function getExpenseSettings(): Promise<ExpenseSettings> {
  const user = await getAuthedUser();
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
  const user = await getAuthedUser();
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
  const user = await getAuthedUser();
  const trimmedTitle = input.title.trim();
  const trimmedIcon = input.icon.trim().toLowerCase();
  const trimmedColor = input.color.trim();
  const normalizedTitle = trimmedTitle.toLowerCase();

  const [existingCategoriesResponse, lastCategoryResponse] = await Promise.all([
    supabase
      .from('categories')
      .select('id, name, is_active')
      .eq('user_id', user.id)
      .eq('type', 'expense')
      .returns<CategoryIdentityRow[]>(),
    supabase
      .from('categories')
      .select('sort_order')
      .eq('user_id', user.id)
      .eq('type', 'expense')
      .order('sort_order', { ascending: false })
      .limit(1)
      .maybeSingle<{ sort_order: number | null }>(),
  ]);

  const { data: existingCategories, error: existingCategoriesError } = existingCategoriesResponse;
  const { data: lastCategory, error: lastCategoryError } = lastCategoryResponse;

  if (existingCategoriesError && !isNoDataError(existingCategoriesError.message)) {
    throw existingCategoriesError;
  }

  if (lastCategoryError && !isNoDataError(lastCategoryError.message)) {
    throw lastCategoryError;
  }

  const nextSortOrder = (lastCategory?.sort_order ?? 0) + 10;
  const matchingCategory = (existingCategories ?? []).find(
    (item) => item.name?.trim().toLowerCase() === normalizedTitle
  );

  if (matchingCategory?.is_active) {
    throw new Error('Вид расхода с таким названием уже существует.');
  }

  let error: { message: string } | null = null;

  if (matchingCategory) {
    const updateResponse = await supabase
      .from('categories')
      .update({
        color: trimmedColor,
        icon: trimmedIcon,
        is_active: true,
        name: trimmedTitle,
        parent_id: null,
        sort_order: nextSortOrder,
        updated_at: new Date().toISOString(),
      })
      .eq('id', matchingCategory.id)
      .eq('user_id', user.id)
      .eq('type', 'expense');

    error = updateResponse.error;
  } else {
    const insertResponse = await supabase.from('categories').insert({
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

    error = insertResponse.error;
  }

  if (error) {
    throw error;
  }
}

export async function updateExpenseCategory(input: UpdateExpenseCategoryInput) {
  const user = await getAuthedUser();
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
  const user = await getAuthedUser();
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
  const user = await getAuthedUser();
  const trimmedName = input.name.trim();
  const trimmedIcon = input.icon.trim().toLowerCase();
  const trimmedColor = input.color.trim();
  const normalizedName = trimmedName.toLowerCase();

  const { data: existingTypes, error: existingTypesError } = await supabase
    .from('obligation_types')
    .select('id, name, is_active')
    .eq('user_id', user.id)
    .returns<ObligationTypeIdentityRow[]>();

  if (existingTypesError && !isNoDataError(existingTypesError.message)) {
    throw existingTypesError;
  }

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
  const matchingType = (existingTypes ?? []).find(
    (item) => item.name?.trim().toLowerCase() === normalizedName
  );

  if (matchingType?.is_active) {
    throw new Error('Вид обязательного платежа с таким названием уже существует.');
  }

  let error: { message: string } | null = null;

  if (matchingType) {
    const updateResponse = await supabase
      .from('obligation_types')
      .update({
        color: trimmedColor,
        icon: trimmedIcon,
        is_active: true,
        name: trimmedName,
        sort_order: nextSortOrder,
        updated_at: new Date().toISOString(),
      })
      .eq('id', matchingType.id)
      .eq('user_id', user.id);

    error = updateResponse.error;
  } else {
    const insertResponse = await supabase.from('obligation_types').insert({
      user_id: user.id,
      name: trimmedName,
      system_key: null,
      icon: trimmedIcon,
      color: trimmedColor,
      sort_order: nextSortOrder,
      is_active: true,
      is_system: false,
    });

    error = insertResponse.error;
  }

  if (error) {
    throw error;
  }
}

export async function updateObligationType(input: UpdateObligationTypeInput) {
  const user = await getAuthedUser();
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
  const user = await getAuthedUser();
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
  const user = await getAuthedUser();
  const trimmedName = input.name.trim();
  const trimmedComment = input.comment?.trim() || null;
  const normalizedName = trimmedName.toLowerCase();

  const { data: existingObligations, error: existingObligationsError } = await supabase
    .from('obligations')
    .select('id, name, is_active, comment, obligation_type_id')
    .eq('user_id', user.id)
    .returns<ObligationIdentityRow[]>();

  if (existingObligationsError && !isNoDataError(existingObligationsError.message)) {
    throw existingObligationsError;
  }

  const matchingObligation = (existingObligations ?? []).find(
    (item) => item.name?.trim().toLowerCase() === normalizedName
  );

  if (matchingObligation?.is_active) {
    throw new Error('Обязательный платеж с таким названием уже существует.');
  }

  const response = matchingObligation
    ? await supabase
        .from('obligations')
        .update({
          comment: trimmedComment,
          is_active: true,
          name: trimmedName,
          obligation_type_id: input.obligationTypeId,
          updated_at: new Date().toISOString(),
        })
        .eq('id', matchingObligation.id)
        .eq('user_id', user.id)
        .select('id')
        .single<{ id: string }>()
    : await supabase
        .from('obligations')
        .insert({
          user_id: user.id,
          obligation_type_id: input.obligationTypeId,
          name: trimmedName,
          comment: trimmedComment,
          is_active: true,
        })
        .select('id')
        .single<{ id: string }>();

  const { data, error } = response;

  if (error) {
    throw error;
  }

  return data.id;
}

export async function updateObligation(input: UpdateObligationInput) {
  const user = await getAuthedUser();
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
  const user = await getAuthedUser();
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

export async function getObligationPeriodPlans(obligationId: string): Promise<ObligationPeriodPlan[]> {
  const user = await getAuthedUser();
  const activePeriod = await getActiveReportingPeriod();

  if (!activePeriod) {
    return [];
  }

  const { data: previousPeriod, error: previousPeriodError } = await supabase
    .from('reporting_periods')
    .select('id, title, start_date, end_date, status')
    .eq('user_id', user.id)
    .lt('start_date', activePeriod.startDate)
    .order('start_date', { ascending: false })
    .limit(1)
    .maybeSingle<ReportingPeriodRow>();

  if (previousPeriodError && !isNoDataError(previousPeriodError.message)) {
    throw previousPeriodError;
  }

  const activePeriodRow: ReportingPeriodRow = {
    end_date: activePeriod.endDate,
    id: activePeriod.id,
    start_date: activePeriod.startDate,
    status: activePeriod.status,
    title: activePeriod.title,
  };
  const sortedPeriods = previousPeriod
    ? [previousPeriod, activePeriodRow]
    : [activePeriodRow];
  const periodIds = sortedPeriods.map((period) => period.id);
  const amountsByPeriodId = new Map<string, number>();

  if (periodIds.length > 0) {
    const { data: amounts, error: amountsError } = await supabase
      .from('obligation_period_amounts')
      .select('period_id, amount')
      .eq('user_id', user.id)
      .eq('obligation_id', obligationId)
      .in('period_id', periodIds)
      .returns<ObligationPeriodAmountRow[]>();

    if (amountsError && !isNoDataError(amountsError.message)) {
      throw amountsError;
    }

    for (const amountRow of amounts ?? []) {
      amountsByPeriodId.set(amountRow.period_id, toNumber(amountRow.amount));
    }
  }

  return sortedPeriods.map((period) => ({
    amount: amountsByPeriodId.get(period.id) ?? null,
    endDate: period.end_date,
    isCurrent: period.status === 'active',
    periodId: period.id,
    startDate: period.start_date,
    title: period.title,
  }));
}

export async function saveObligationPeriodPlans(input: SaveObligationPeriodPlansInput) {
  const user = await getAuthedUser();
  const periodIds = input.entries.map((entry) => entry.periodId);

  if (periodIds.length === 0) {
    return;
  }

  const [paymentsResponse, periodsResponse] = await Promise.all([
    supabase
      .from('transactions')
      .select('period_id, amount')
      .eq('user_id', user.id)
      .eq('obligation_id', input.obligationId)
      .eq('type', 'expense')
      .in('period_id', periodIds)
      .returns<PeriodPaymentAmountRow[]>(),
    supabase
      .from('reporting_periods')
      .select('id, title')
      .eq('user_id', user.id)
      .in('id', periodIds)
      .returns<ReportingPeriodTitleRow[]>(),
  ]);

  if (paymentsResponse.error && !isNoDataError(paymentsResponse.error.message)) {
    throw paymentsResponse.error;
  }

  if (periodsResponse.error && !isNoDataError(periodsResponse.error.message)) {
    throw periodsResponse.error;
  }

  const paidAmountsByPeriodId = new Map<string, number>();

  for (const payment of paymentsResponse.data ?? []) {
    paidAmountsByPeriodId.set(
      payment.period_id,
      (paidAmountsByPeriodId.get(payment.period_id) ?? 0) + toNumber(payment.amount)
    );
  }

  const periodTitlesById = new Map((periodsResponse.data ?? []).map((period) => [period.id, period.title]));

  for (const entry of input.entries) {
    const paidAmount = paidAmountsByPeriodId.get(entry.periodId) ?? 0;
    const nextAmount = entry.amount ?? 0;

    if (nextAmount < paidAmount) {
      const periodTitle = periodTitlesById.get(entry.periodId) ?? 'выбранного периода';
      throw new Error(
        `Нельзя сохранить сумму по периоду «${periodTitle}» меньше уже оплаченного. Уже оплачено: ${formatCurrency(
          paidAmount
        )}.`
      );
    }
  }

  for (const entry of input.entries) {
    if (entry.amount === null || entry.amount <= 0) {
      const { error: deleteAmountError } = await supabase
        .from('obligation_period_amounts')
        .delete()
        .eq('user_id', user.id)
        .eq('obligation_id', input.obligationId)
        .eq('period_id', entry.periodId);

      if (deleteAmountError) {
        throw deleteAmountError;
      }

      continue;
    }

    const { error: upsertAmountError } = await supabase.from('obligation_period_amounts').upsert(
      {
        user_id: user.id,
        obligation_id: input.obligationId,
        period_id: entry.periodId,
        amount: entry.amount,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: 'obligation_id,period_id',
      }
    );

    if (upsertAmountError) {
      throw upsertAmountError;
    }
  }
}

export async function createPiggyBankMovement(input: CreatePiggyBankMovementInput) {
  const user = await getAuthedUser();

  if (!isValidPeriodId(input.periodId)) {
    throw new Error('Не удалось определить отчётный период. Обновите экран и попробуйте снова.');
  }

  if (input.amount <= 0) {
    throw new Error('Сумма должна быть больше нуля.');
  }

  if (input.movementType === 'withdrawal') {
    const { data: movements, error: movementsError } = await supabase
      .from('piggy_bank_movements')
      .select('amount, movement_type')
      .eq('user_id', user.id)
      .returns<Array<{ amount: number | string | null; movement_type: string | null }>>();

    if (movementsError && !isNoDataError(movementsError.message)) {
      throw movementsError;
    }

    let balance = 0;

    for (const movement of movements ?? []) {
      const amount = toNumber(movement.amount);
      balance += movement.movement_type === 'withdrawal' ? -amount : amount;
    }

    if (input.amount > balance) {
      throw new Error(
        `Нельзя снять больше, чем есть в копилке. Доступно: ${formatCurrency(Math.max(balance, 0))}.`
      );
    }
  }

  const { error } = await supabase.from('piggy_bank_movements').insert({
    user_id: user.id,
    period_id: input.periodId,
    amount: input.amount,
    movement_type: input.movementType,
  });

  if (error) {
    throw error;
  }
}

export async function createSavingsGoal(input: CreateSavingsGoalInput) {
  const user = await getAuthedUser();
  const trimmedName = input.name.trim();
  const normalizedName = trimmedName.toLowerCase();

  const { data: existingGoals, error: existingGoalsError } = await supabase
    .from('savings_goals')
    .select('id, name, is_active')
    .eq('user_id', user.id)
    .returns<Array<{ id: string; is_active: boolean | null; name: string | null }>>();

  if (existingGoalsError && !isNoDataError(existingGoalsError.message)) {
    throw existingGoalsError;
  }

  const matchingGoal = (existingGoals ?? []).find(
    (item) => item.name?.trim().toLowerCase() === normalizedName
  );

  if (matchingGoal?.is_active) {
    throw new Error('Цель накопления с таким названием уже существует.');
  }

  if (input.targetAmount <= 0) {
    throw new Error('Целевая сумма должна быть больше нуля.');
  }

  const response = matchingGoal
    ? await supabase
        .from('savings_goals')
        .update({
          is_active: true,
          name: trimmedName,
          saved_amount: 0,
          target_amount: input.targetAmount,
          updated_at: new Date().toISOString(),
        })
        .eq('id', matchingGoal.id)
        .eq('user_id', user.id)
        .select('id')
        .single<{ id: string }>()
    : await supabase
        .from('savings_goals')
        .insert({
          user_id: user.id,
          name: trimmedName,
          target_amount: input.targetAmount,
          saved_amount: 0,
          is_active: true,
        })
        .select('id')
        .single<{ id: string }>();

  const { data, error } = response;

  if (error) {
    throw error;
  }

  return data.id;
}

export async function updateSavingsGoal(input: UpdateSavingsGoalInput) {
  const user = await getAuthedUser();
  const trimmedName = input.name.trim();

  if (input.targetAmount <= 0) {
    throw new Error('Целевая сумма должна быть больше нуля.');
  }

  const { data: existingGoal, error: existingGoalError } = await supabase
    .from('savings_goals')
    .select('saved_amount')
    .eq('id', input.id)
    .eq('user_id', user.id)
    .eq('is_active', true)
    .maybeSingle<{ saved_amount: number | string | null }>();

  if (existingGoalError && !isNoDataError(existingGoalError.message)) {
    throw existingGoalError;
  }

  if (!existingGoal) {
    throw new Error('Цель накопления не найдена.');
  }

  const savedAmount = toNumber(existingGoal.saved_amount);

  if (input.targetAmount < savedAmount) {
    throw new Error('Целевая сумма не может быть меньше уже накопленной.');
  }

  const { error } = await supabase
    .from('savings_goals')
    .update({
      name: trimmedName,
      target_amount: input.targetAmount,
      updated_at: new Date().toISOString(),
    })
    .eq('id', input.id)
    .eq('user_id', user.id);

  if (error) {
    throw error;
  }
}

export async function adjustSavingsGoalAmount(input: AdjustSavingsGoalAmountInput) {
  const user = await getAuthedUser();

  if (!isValidPeriodId(input.periodId)) {
    throw new Error('Не удалось определить отчётный период. Обновите экран и попробуйте снова.');
  }

  if (input.amount <= 0) {
    throw new Error('Сумма должна быть больше нуля.');
  }

  const { data: goal, error: goalError } = await supabase
    .from('savings_goals')
    .select('id, saved_amount, target_amount')
    .eq('id', input.id)
    .eq('user_id', user.id)
    .eq('is_active', true)
    .maybeSingle<{ id: string; saved_amount: number | string | null; target_amount: number | string | null }>();

  if (goalError && !isNoDataError(goalError.message)) {
    throw goalError;
  }

  if (!goal) {
    throw new Error('Цель накопления не найдена.');
  }

  const currentSavedAmount = toNumber(goal.saved_amount);
  const targetAmount = toNumber(goal.target_amount);
  let nextSavedAmount = currentSavedAmount;

  if (input.adjustmentType === 'deposit') {
    nextSavedAmount = currentSavedAmount + input.amount;

    if (nextSavedAmount > targetAmount) {
      throw new Error(
        `Нельзя накопить больше цели. Осталось: ${formatCurrency(Math.max(targetAmount - currentSavedAmount, 0))}.`
      );
    }
  } else if (input.amount > currentSavedAmount) {
    throw new Error(
      `Нельзя снять больше, чем накоплено. Доступно: ${formatCurrency(currentSavedAmount)}.`
    );
  } else {
    nextSavedAmount = currentSavedAmount - input.amount;
  }

  const { error } = await supabase
    .from('savings_goals')
    .update({
      saved_amount: nextSavedAmount,
      updated_at: new Date().toISOString(),
    })
    .eq('id', input.id)
    .eq('user_id', user.id);

  if (error) {
    throw error;
  }

  const { error: movementError } = await supabase.from('savings_goal_movements').insert({
    user_id: user.id,
    goal_id: input.id,
    period_id: input.periodId,
    amount: input.amount,
    movement_type: input.adjustmentType,
  });

  if (movementError) {
    throw movementError;
  }
}

export async function archiveSavingsGoal(goalId: string) {
  const user = await getAuthedUser();
  const { error } = await supabase
    .from('savings_goals')
    .update({
      is_active: false,
      updated_at: new Date().toISOString(),
    })
    .eq('id', goalId)
    .eq('user_id', user.id);

  if (error) {
    throw error;
  }
}
