export type TransactionType = 'income' | 'expense';

export type TransactionItem = {
  amount: number;
  categoryColor: string | null;
  categoryIcon: string | null;
  categoryId: string | null;
  categorySlug: string | null;
  comment: string | null;
  id: string;
  obligationId: string | null;
  obligationName: string | null;
  periodId: string | null;
  receivedDate: string | null;
  title: string;
  type: TransactionType;
};

export type TransactionsOverview = {
  activePeriodEndDate: string | null;
  activePeriodStartDate: string | null;
  activePeriodTitle: string | null;
  balance: number;
  hasActivePeriod: boolean;
  totalExpense: number;
  totalIncome: number;
  transactions: TransactionItem[];
};

export type CreateIncomeTransactionInput = {
  amount: number;
  categoryId: string | null;
  comment?: string | null;
  transactionDate: string;
};

export type CreateExpenseTransactionInput = {
  amount: number;
  categoryId?: string | null;
  comment?: string | null;
  obligationId?: string | null;
  transactionDate: string;
};

export type UpdateIncomeTransactionInput = CreateIncomeTransactionInput & {
  id: string;
};

export type UpdateExpenseTransactionInput = CreateExpenseTransactionInput & {
  id: string;
};
