export type ExpenseCategory = {
  color: string | null;
  icon: string | null;
  id: string;
  isActive: boolean;
  level: number;
  parentId: string | null;
  slug: string | null;
  categorySortOrder: number | null;
  title: string;
};

export type ExpenseTransaction = {
  amount: number;
  categoryId: string | null;
  comment: string | null;
  id: string;
  obligationId: string | null;
  obligationName: string | null;
  periodId: string | null;
  receivedDate: string | null;
  title: string;
};

export type ObligationType = {
  color: string | null;
  icon: string | null;
  id: string;
  isActive: boolean;
  isSystem: boolean;
  name: string;
  sortOrder: number | null;
  systemKey: string | null;
};

export type Obligation = {
  comment: string | null;
  createdAt: string | null;
  currentPeriodAmount: number | null;
  id: string;
  isActive: boolean;
  name: string;
  obligationType: ObligationType | null;
  obligationTypeId: string;
};

export type ObligationPeriodPlan = {
  amount: number | null;
  endDate: string | null;
  isCurrent: boolean;
  periodId: string;
  startDate: string;
  title: string;
};

export type SaveObligationPeriodPlanEntry = {
  amount: number | null;
  periodId: string;
};

export type SaveObligationPeriodPlansInput = {
  entries: SaveObligationPeriodPlanEntry[];
  obligationId: string;
};

export type ExpensesOverview = {
  expenses: ExpenseTransaction[];
  obligationTypes: ObligationType[];
  obligations: Obligation[];
};

export type ExpenseSettings = {
  categories: ExpenseCategory[];
};

export type ObligationTypeSettings = {
  types: ObligationType[];
};
