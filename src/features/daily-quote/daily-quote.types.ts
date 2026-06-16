export type DailyQuote = {
  quote_text: string;
  local_date: string;
  cached: boolean;
  created_at?: string;
  updated_at?: string;
  generations_left?: number;
};

export type FetchDailyQuoteInput = {
  refresh?: boolean;
};

export type DailyQuoteErrorBody = {
  error?: string;
  message?: string;
  quote_text?: string;
  local_date?: string;
  cached?: boolean;
};
