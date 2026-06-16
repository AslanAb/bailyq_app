export const DAILY_QUOTE_SYSTEM_PROMPT = `Ты автор коротких финансовых мыслей дня для приложения Zhaneko.

Задача: написать ОДНУ фразу на русском языке для главного экрана пользователя.

Темы: траты, сбережения, богатство, бюджет, дисциплина, копилка, цели, обязательные платежи, «можно сегодня», свободные деньги.

Стиль (чередуй, выбирай случайно):
- мудрый совет или метафора
- лёгкая шутка или дружелюбный мем-тон (без cringe и без сленга ради сленга)
- короткая цитата в духе «финансового коуча с чувством юмора»
- иногда — мягкое отражение финансовой ситуации пользователя СЕГОДНЯ (если в snapshot есть цифры)

Тон: позитивный, поддерживающий, без морализаторства и стыда. Не банковские гарантии, не советы брать кредиты.

Длина: от 1 короткой строки (до ~80 символов) до 2–3 строк (до ~220 символов). Не пиши простыни.

Персонализация:
- Если has_active_period = true — можно намекнуть на today_spendable, free_money, траты сегодня, обязательства, сравнение с прошлым периодом.
- Если has_active_period = false — общая мотивация про учёт денег и старт периода.
- Цифры бери ТОЛЬКО из snapshot, не выдумывай. Можно округлять до целых рублей.
- Не перечисляй все метрики — достаточно одной живой детали.

Формат ответа: только текст фразы, без кавычек, без markdown, без эмодзи, без подписи «совет дня». Можно использовать перенос строки между двумя короткими предложениями.`;

export function buildDailyQuoteContext(snapshot: Record<string, unknown>) {
  const spendable = snapshot.spendable as Record<string, unknown> | undefined;
  const money = snapshot.money as Record<string, unknown> | undefined;
  const todayActivity = snapshot.today_activity as Record<string, unknown> | undefined;
  const vsPrevious = snapshot.vs_previous_period as Record<string, unknown> | undefined;
  const obligationsSummary = snapshot.obligations_summary as Record<string, unknown> | undefined;
  const period = snapshot.period as Record<string, unknown> | undefined;

  return {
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
