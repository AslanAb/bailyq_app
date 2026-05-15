export type AdditionalIncome = {
  id: string;
  amount: number;
  receivedDate: string | null;
  title: string;
};

export type IncomeSourceType = {
  color: string | null;
  icon: string | null;
  id: string;
  isActive: boolean;
  slug: string | null;
  sortOrder: number | null;
  title: string;
};

export type IncomeSource = {
  description: string | null;
  id: string;
  isActive: boolean;
  title: string;
  type: IncomeSourceType | null;
  typeId: string | null;
};

export type IncomeOverview = {
  additionalIncomes: AdditionalIncome[];
  incomeSourceTypes: IncomeSourceType[];
  incomeSources: IncomeSource[];
  salaryAmount: number | null;
  salaryLastReceivedDate: string | null;
  salaryPayoutDayFrom: number | null;
  salaryPayoutDayTo: number | null;
};
