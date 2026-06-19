import { buildDailyQuoteSystemPrompt } from './zhaneko-persona.ts';

export const DAILY_QUOTE_SYSTEM_PROMPT = buildDailyQuoteSystemPrompt();

export function buildDailyQuoteContext(snapshot: Record<string, unknown>) {
  const spendable = snapshot.spendable as Record<string, unknown> | undefined;
  const money = snapshot.money as Record<string, unknown> | undefined;
  const todayActivity = snapshot.today_activity as Record<string, unknown> | undefined;
  const vsPrevious = snapshot.vs_previous_period as Record<string, unknown> | undefined;
  const obligationsSummary = snapshot.obligations_summary as Record<string, unknown> | undefined;
  const period = snapshot.period as Record<string, unknown> | undefined;

  return {
    country: 'KZ',
    currency: 'KZT',
    currency_symbol: '₸',
    currency_label: 'тенге',
    amount_format_example: '12 500 ₸',
    has_active_period: snapshot.has_active_period ?? false,
    timezone: snapshot.timezone ?? null,
    period_title: period?.title ?? null,
    days_until_next_salary: period?.days_until_next_salary ?? null,
    today_spendable: spendable?.today_spendable ?? null,
    next_days_spendable: spendable?.next_days_spendable ?? null,
    free_money: money?.free_money ?? null,
    current_balance: money?.current_balance ?? null,
    today_activity_summary: todayActivity?.summary ?? null,
    spent_today_ordinary: todayActivity?.spent_today_ordinary ?? spendable?.today_ordinary_expenses_total ?? null,
    obligations_remaining: obligationsSummary?.remaining_total ?? null,
    vs_previous_ordinary_expenses: vsPrevious?.ordinary_expenses_delta ?? null,
  };
}
