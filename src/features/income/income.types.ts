export type AdditionalIncome = {
  id: string;
  amount: number;
  categoryId: string | null;
  receivedDate: string | null;
  title: string;
};

export type IncomeCategory = {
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

export type IncomeSource = IncomeCategory;

export type QuickIncomeCategory = IncomeCategory & {
  quickEntryId: string;
  quickSortOrder: number | null;
};

export type IncomeOverview = {
  additionalIncomes: AdditionalIncome[];
  incomeSources: IncomeSource[];
  salaryAmount: number | null;
  salaryLastReceivedDate: string | null;
  salaryPayoutDayFrom: number | null;
  salaryPayoutDayTo: number | null;
};

export type IncomeSettings = {
  categories: IncomeCategory[];
  quickCategories: QuickIncomeCategory[];
};
