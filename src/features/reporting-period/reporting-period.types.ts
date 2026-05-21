export type ReportingPeriod = {
  endDate: string | null;
  id: string;
  startDate: string;
  status: 'active' | 'closed';
  title: string;
};

export type StartReportingPeriodInput = {
  startDate: string;
};
