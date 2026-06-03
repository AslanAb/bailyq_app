import { getActiveReportingPeriod } from '@/src/features/reporting-period/reporting-period.repository';
import {
  CreateExpenseTransactionInput,
  CreateIncomeTransactionInput,
  TransactionItem,
  TransactionsOverview,
  TransactionType,
  UpdateExpenseTransactionInput,
  UpdateIncomeTransactionInput,
} from '@/src/features/transactions/transactions.types';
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

type ObligationRow = {
  id: string;
  name: string | null;
};

type TransactionRow = {
  amount: number | string | null;
  category: CategoryRow | CategoryRow[] | null;
  category_id: string | null;
  comment: string | null;
  created_at: string | null;
  id: string;
  obligation: ObligationRow | ObligationRow[] | null;
  obligation_id: string | null;
  period_id: string | null;
  title: string | null;
  transaction_date: string | null;
  type: TransactionType;
  user_id: string;
};

const transactionSelect =
  'id, type, amount, transaction_date, created_at, category_id, period_id, obligation_id, title, comment, user_id, category:categories(id, name, slug, icon, color, sort_order, is_active, level, parent_id, user_id), obligation:obligations(id, name)';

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

function mapTransactionRow(item: TransactionRow): TransactionItem {
  const joinedCategory = Array.isArray(item.category) ? item.category[0] : item.category;
  const joinedObligation = Array.isArray(item.obligation) ? item.obligation[0] : item.obligation;
  const defaultTitle = item.type === 'income' ? 'Доход' : 'Расход';

  return {
    id: item.id,
    type: item.type,
    amount: toNumber(item.amount),
    categoryId: item.category_id ?? null,
    categoryColor: joinedCategory?.color ?? null,
    categoryIcon: joinedCategory?.icon ?? null,
    categorySlug: joinedCategory?.slug ?? null,
    comment: item.comment ?? null,
    obligationId: item.obligation_id ?? null,
    obligationName: joinedObligation?.name?.trim() || null,
    periodId: item.period_id ?? null,
    receivedDate: item.transaction_date ?? item.created_at,
    title:
      joinedObligation?.name?.trim() ||
      joinedCategory?.name?.trim() ||
      item.title?.trim() ||
      defaultTitle,
  };
}

async function fetchScopedTransactions(
  userId: string,
  type?: TransactionType,
  periodId?: string
) {
  let activePeriod = null as Awaited<ReturnType<typeof getActiveReportingPeriod>>;
  let resolvedPeriodId = periodId ?? null;

  if (!resolvedPeriodId) {
    activePeriod = await getActiveReportingPeriod();
    resolvedPeriodId = activePeriod?.id ?? null;
  }

  let query = supabase.from('transactions').select(transactionSelect).eq('user_id', userId);

  if (type) {
    query = query.eq('type', type);
  }

  if (!resolvedPeriodId) {
    return {
      activePeriod: null,
      transactions: [],
    };
  }

  query = query.eq('period_id', resolvedPeriodId);

  const { data, error } = await query
    .order('transaction_date', { ascending: false })
    .order('created_at', { ascending: false })
    .returns<TransactionRow[]>();

  if (error && !isNoDataError(error.message)) {
    throw error;
  }

  return {
    activePeriod,
    transactions: (data ?? []).map(mapTransactionRow),
  };
}

export async function getTransactionsOverview(): Promise<TransactionsOverview> {
  const user = await getCurrentUser();
  const { activePeriod, transactions } = await fetchScopedTransactions(user.id);

  const totalIncome = transactions
    .filter((item) => item.type === 'income')
    .reduce((sum, item) => sum + item.amount, 0);
  const totalExpense = transactions
    .filter((item) => item.type === 'expense')
    .reduce((sum, item) => sum + item.amount, 0);

  return {
    activePeriodEndDate: activePeriod?.endDate ?? null,
    activePeriodStartDate: activePeriod?.startDate ?? null,
    activePeriodTitle: activePeriod?.title ?? null,
    balance: totalIncome - totalExpense,
    hasActivePeriod: !!activePeriod,
    totalExpense,
    totalIncome,
    transactions,
  };
}

export async function getScopedIncomeTransactions(periodId?: string) {
  const user = await getCurrentUser();
  const { transactions } = await fetchScopedTransactions(user.id, 'income', periodId);

  return transactions;
}

export async function getScopedExpenseTransactions(periodId?: string) {
  const user = await getCurrentUser();
  const { transactions } = await fetchScopedTransactions(user.id, 'expense', periodId);

  return transactions;
}

export async function createIncomeTransaction(input: CreateIncomeTransactionInput) {
  const user = await getCurrentUser();

  if (input.amount <= 0) {
    throw new Error('Сумма должна быть больше нуля.');
  }

  const { data, error } = await supabase
    .from('transactions')
    .insert({
      user_id: user.id,
      type: 'income',
      amount: input.amount,
      category_id: input.categoryId,
      comment: input.comment?.trim() || null,
      transaction_date: input.transactionDate,
    })
    .select('id')
    .single<{ id: string }>();

  if (error) {
    throw error;
  }

  return data.id;
}

export async function createExpenseTransaction(input: CreateExpenseTransactionInput) {
  const user = await getCurrentUser();
  const obligationId = input.obligationId?.trim() || null;
  const categoryId = input.categoryId?.trim() || null;

  if (input.amount <= 0) {
    throw new Error('Сумма должна быть больше нуля.');
  }

  if (obligationId && categoryId) {
    throw new Error('Укажите либо категорию расхода, либо обязательный платёж.');
  }

  if (!obligationId && !categoryId) {
    throw new Error('Выберите категорию или обязательный платёж.');
  }

  if (obligationId) {
    const activePeriod = await getActiveReportingPeriod();

    if (!activePeriod) {
      throw new Error('Для оплаты обязательного платежа нужен активный отчётный период.');
    }
  }

  const { data, error } = await supabase
    .from('transactions')
    .insert({
      user_id: user.id,
      type: 'expense',
      amount: input.amount,
      category_id: categoryId,
      obligation_id: obligationId,
      comment: input.comment?.trim() || null,
      transaction_date: input.transactionDate,
    })
    .select('id')
    .single<{ id: string }>();

  if (error) {
    throw error;
  }

  return data.id;
}

export async function updateIncomeTransaction(input: UpdateIncomeTransactionInput) {
  const user = await getCurrentUser();

  if (input.amount <= 0) {
    throw new Error('Сумма должна быть больше нуля.');
  }

  if (!input.categoryId) {
    throw new Error('Выберите категорию дохода.');
  }

  const { data, error } = await supabase
    .from('transactions')
    .update({
      amount: input.amount,
      category_id: input.categoryId,
      comment: input.comment?.trim() || null,
      transaction_date: input.transactionDate,
      updated_at: new Date().toISOString(),
    })
    .eq('id', input.id)
    .eq('user_id', user.id)
    .eq('type', 'income')
    .select('id')
    .single<{ id: string }>();

  if (error) {
    throw error;
  }

  return data.id;
}

export async function updateExpenseTransaction(input: UpdateExpenseTransactionInput) {
  const user = await getCurrentUser();
  const obligationId = input.obligationId?.trim() || null;
  const categoryId = input.categoryId?.trim() || null;

  if (input.amount <= 0) {
    throw new Error('Сумма должна быть больше нуля.');
  }

  if (obligationId && categoryId) {
    throw new Error('Укажите либо категорию расхода, либо обязательный платёж.');
  }

  if (!obligationId && !categoryId) {
    throw new Error('Выберите категорию или обязательный платёж.');
  }

  if (obligationId) {
    const activePeriod = await getActiveReportingPeriod();

    if (!activePeriod) {
      throw new Error('Для оплаты обязательного платежа нужен активный отчётный период.');
    }
  }

  const { data, error } = await supabase
    .from('transactions')
    .update({
      amount: input.amount,
      category_id: categoryId,
      obligation_id: obligationId,
      comment: input.comment?.trim() || null,
      transaction_date: input.transactionDate,
      updated_at: new Date().toISOString(),
    })
    .eq('id', input.id)
    .eq('user_id', user.id)
    .eq('type', 'expense')
    .select('id')
    .single<{ id: string }>();

  if (error) {
    throw error;
  }

  return data.id;
}

export async function deleteTransaction(transactionId: string) {
  const user = await getCurrentUser();

  const { data, error } = await supabase
    .from('transactions')
    .delete()
    .eq('id', transactionId)
    .eq('user_id', user.id)
    .select('id')
    .single<{ id: string }>();

  if (error) {
    throw error;
  }

  return data.id;
}
