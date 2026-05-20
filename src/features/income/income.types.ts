export type IncomeTransaction = {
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

export type IncomeOverview = {
  incomes: IncomeTransaction[];
};

export type IncomeSettings = {
  categories: IncomeCategory[];
};
