-- AI snapshot: explicit spendable fields, product definitions, and business rules for the assistant.

create or replace function public.get_spendable_limits_json(
  p_free_money numeric,
  p_today_ordinary_expenses numeric,
  p_days_until_next_salary int
)
returns jsonb
language plpgsql
immutable
set search_path to 'public'
as $function$
declare
  v_start_of_day_free numeric;
  v_base_today numeric;
  v_today_spendable numeric;
  v_free_for_next numeric;
  v_next_days numeric;
begin
  if p_days_until_next_salary <= 0 then
    return jsonb_build_object(
      'start_of_day_free_money', 0,
      'today_budget_at_day_start', 0,
      'today_spendable', 0,
      'next_days_spendable', 0,
      'today_ordinary_expenses_total', coalesce(p_today_ordinary_expenses, 0)
    );
  end if;

  v_start_of_day_free := p_free_money + p_today_ordinary_expenses;
  v_base_today := greatest(0, floor(v_start_of_day_free / p_days_until_next_salary));
  v_today_spendable := greatest(
    0,
    least(p_free_money, v_base_today - p_today_ordinary_expenses)
  );

  if p_days_until_next_salary = 1 then
    return jsonb_build_object(
      'start_of_day_free_money', v_start_of_day_free,
      'today_budget_at_day_start', v_base_today,
      'today_spendable', v_today_spendable,
      'next_days_spendable', 0,
      'today_ordinary_expenses_total', coalesce(p_today_ordinary_expenses, 0)
    );
  end if;

  v_free_for_next := greatest(0, p_free_money - v_today_spendable);
  v_next_days := floor(v_free_for_next / (p_days_until_next_salary - 1));

  return jsonb_build_object(
    'start_of_day_free_money', v_start_of_day_free,
    'today_budget_at_day_start', v_base_today,
    'today_spendable', v_today_spendable,
    'next_days_spendable', v_next_days,
    'today_ordinary_expenses_total', coalesce(p_today_ordinary_expenses, 0)
  );
end;
$function$;

create or replace function public.get_ai_snapshot_definitions_json()
returns jsonb
language sql
immutable
set search_path to 'public'
as $$
  select jsonb_build_object(
    'reporting_period', 'Отчётный период Bailyq: интервал от даты старта до следующей зарплаты. Все ключевые цифры относятся к активному периоду.',
    'current_balance', 'Баланс периода: opening_balance плюс все доходы минус все расходы периода (обычные, обязательства, копилка, цели). Это «сколько денег в периоде» в целом.',
    'opening_balance', 'Остаток денег, перенесённый из прошлого: сумма всех операций до start_date текущего периода.',
    'free_money', 'Свободные деньги до зарплаты на ВЕСЬ оставшийся период. Уже вычтены незакрытые обязательства, деньги в копилке и накопления по целям. Это НЕ лимит на сегодня.',
    'today_spendable', 'ОСТАТОК на сегодня для обычных трат. Та же цифра, что блок «Можно сегодня» на главном экране. Уменьшается при каждой обычной трате в текущий календарный день. Snapshot уже актуален — не говори, что траты «ещё не учтены».',
    'today_budget_at_day_start', 'Рекомендованный лимит на сегодня на НАЧАЛО дня (до сегодняшних трат). В течение дня не меняется, в отличие от today_spendable.',
    'today_ordinary_expenses_total', 'Сколько уже потрачено СЕГОДНЯ на обычные расходы (категории расходов, не обязательства). Каждая такая трата уменьшает today_spendable и free_money.',
    'start_of_day_free_money', 'Свободные деньги, как если бы сегодняшних обычных трат ещё не было: free_money + today_ordinary_expenses_total. Используется для расчёта дневного лимита.',
    'next_days_spendable', 'Рекомендуемый лимит на каждый из СЛЕДУЮЩИХ дней до зарплаты (не включая сегодня). Блок «В след. дни» на главном экране.',
    'days_until_next_salary', 'Сколько календарных дней до следующей зарплаты по salary_day_of_month и start_date периода.',
    'ordinary_expenses', 'Обычные расходы — траты по категориям (category_id). Уменьшают баланс, free_money и today_spendable (если трата сегодня).',
    'obligations', 'Обязательные платежи (ОП): ипотека, коммуналка, кредиты и т.п. Привязаны к obligation_id, не к категории. План на период — obligations_summary.planned_total, оплачено — paid_total, осталось — remaining_total.',
    'obligations_remaining_total', 'Сумма обязательств, которые ещё не закрыты в текущем периоде. Уже вычтена из free_money.',
    'piggy_bank', 'Копилка — отложенные деньги пользователя. Баланс копилки уменьшает free_money. Пополнение копилки — расход периода, но это перевод «в себя», не обычная трата.',
    'savings_goals', 'Цели накопления — saved_amount по активным целям уменьшает free_money.',
    'safety_buffer', 'Подушка безопасности из настроек: сумма, которую пользователь хочет не трогать. Передаётся для контекста; при советах учитывай, что пользователь может не хотеть опускаться ниже этого уровня.',
    'income', 'Доходы периода — операции type=income. Увеличивают баланс и free_money.',
    'recorded_at_local_time', 'Локальное время записи операции (HH:MM) в timezone пользователя.',
    'recorded_hour_local', 'Час записи операции в локальном часовом поясе.',
    'timezone', 'IANA-часовой пояс пользователя (например Europe/Moscow). «Сегодня» и today_ordinary_expenses считаются по календарной дате сервера БД (current_date), время операций показано в timezone.',
    'transactions', 'Все операции текущего отчётного периода.',
    'vs_previous_period', 'Сравнение текущего периода с предыдущим: проценты изменений по метрикам и категориям.'
  );
$$;

create or replace function public.get_ai_business_rules_json()
returns jsonb
language sql
immutable
set search_path to 'public'
as $$
  select jsonb_build_array(
    'Главный принцип: бэкенд считает цифры, ты объясняешь. Не пересчитывай суммы сам — используй готовые поля snapshot.',
    'На вопрос «сколько могу потратить сегодня» / «можно сегодня» отвечай spendable.today_spendable. Не подставляй money.free_money.',
    'spendable.today_spendable — это ОСТАТОК на сегодня, не лимит «с утра». Он уже уменьшен на spendable.today_ordinary_expenses_total.',
    'При каждой обычной трате сегодня today_spendable и free_money становятся меньше. Snapshot на момент запроса уже отражает все операции за сегодня.',
    'spendable.today_budget_at_day_start — лимит на начало дня. Формула: floor(start_of_day_free_money / days_until_next_salary). Сегодняшние траты его не меняют.',
    'Связь: today_spendable = min(free_money, today_budget_at_day_start - today_ordinary_expenses_total). Не пересчитывай — значения уже в snapshot.',
    'money.free_money — на весь период до зарплаты. spendable.next_days_spendable — ориентир на каждый из следующих дней (не сегодня).',
    'current_balance и free_money — разные вещи. Баланс — все деньги периода; свободные — после резерва под обязательства, копилку и цели.',
    'free_money = max(0, current_balance - obligations_remaining - piggy_bank_balance - savings_goals_saved). Цифра уже посчитана в money.free_money.',
    'Обычные расходы (category_id) и обязательства (obligation_id) — разные типы трат. ОП не входят в today_ordinary_expenses_total.',
    'Оплата обязательства уменьшает free_money и current_balance, но не увеличивает today_ordinary_expenses_total.',
    'Пополнение копилки уменьшает free_money; это осознанный перевод, не «лишняя трата». Вывод из копилки возвращает деньги в доступные.',
    'Если пользователь спрашивает, хватит ли на обязательство — смотри obligations_summary.remaining_total и money.free_money.',
    'Для паттернов трат используй current_period_activity: transactions, category_expenses, daily_totals, spending_by_weekday, spending_by_hour_local.',
    'Для сравнения с прошлым периодом — vs_previous_period и previous_period_activity.',
    'obligation_payment_habits — когда пользователь обычно платит ОП (день месяца, день недели, час).',
    'Если has_active_period = false — скажи, что нет активного отчётного периода, и не выдумывай цифры.',
    'Не давай банковских, юридических или инвестиционных гарантий. Не советуй кредиты как безопасное решение.',
    'Отвечай на русском: сначала короткий вывод с цифрой из snapshot, затем 2–4 причины, затем практический совет.'
  );
$$;

drop function if exists public.get_ai_financial_snapshot();
drop function if exists public.get_ai_financial_snapshot(text);

create or replace function public.get_ai_financial_snapshot(p_timezone text default null)
returns jsonb
language plpgsql
volatile
security invoker
set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_dashboard record;
  v_obligations jsonb;
  v_comparison jsonb;
  v_salary_day int := 10;
  v_safety_buffer numeric := 0;
  v_timezone text;
  v_days_until_salary int;
  v_days_in_period int;
  v_next_salary date;
  v_spendable jsonb;
  v_today_activity jsonb;
  v_previous_period_id uuid;
  v_previous_period_title text;
  v_current_activity jsonb;
  v_previous_activity jsonb;
  v_vs_previous jsonb;
  v_user_catalogs jsonb;
  v_definitions jsonb := public.get_ai_snapshot_definitions_json();
  v_business_rules jsonb := public.get_ai_business_rules_json();
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select
    coalesce(fs.salary_day_of_month, 10),
    coalesce(fs.safety_buffer, 0),
    public.normalize_ai_timezone(coalesce(nullif(trim(p_timezone), ''), fs.timezone))
  into v_salary_day, v_safety_buffer, v_timezone
  from public.financial_settings fs
  where fs.user_id = v_user_id;

  if not found then
    v_salary_day := 10;
    v_safety_buffer := 0;
    v_timezone := public.normalize_ai_timezone(p_timezone);
  end if;

  if nullif(trim(p_timezone), '') is not null then
    update public.financial_settings fs
    set timezone = v_timezone
    where fs.user_id = v_user_id;
  end if;

  select
    d.period_id,
    d.period_title,
    d.period_start_date,
    d.opening_balance,
    d.current_balance,
    d.income_total,
    d.ordinary_expenses_total,
    d.today_ordinary_expenses_total,
    d.obligations_planned_total,
    d.obligations_paid_total,
    d.obligations_remaining_total,
    d.piggy_bank_balance,
    d.piggy_bank_deposits_total,
    d.piggy_bank_withdrawals_total,
    d.savings_goals_deposits_total,
    d.savings_goals_withdrawals_total,
    d.free_money
  into v_dashboard
  from public.get_active_period_dashboard() d
  limit 1;

  select coalesce(jsonb_agg(to_jsonb(o)), '[]'::jsonb)
  into v_obligations
  from public.get_active_period_obligation_status() o;

  select coalesce(jsonb_agg(to_jsonb(c)), '[]'::jsonb)
  into v_comparison
  from public.get_periods_comparison(6) c;

  if v_dashboard.period_id is null then
    v_user_catalogs := public.get_ai_user_financial_catalogs_json(null, v_timezone);

    return jsonb_build_object(
      'has_active_period', false,
      'timezone', v_timezone,
      'definitions', v_definitions,
      'business_rules', v_business_rules,
      'user_catalogs', coalesce(v_user_catalogs, '{}'::jsonb),
      'obligations', coalesce(v_obligations, '[]'::jsonb),
      'periods_comparison', coalesce(v_comparison, '[]'::jsonb)
    );
  end if;

  select rp.id, rp.title
  into v_previous_period_id, v_previous_period_title
  from public.reporting_periods rp
  where rp.user_id = v_user_id
    and rp.start_date < v_dashboard.period_start_date
  order by rp.start_date desc, rp.created_at desc
  limit 1;

  v_user_catalogs := public.get_ai_user_financial_catalogs_json(v_dashboard.period_id, v_timezone);
  v_current_activity := public.get_ai_period_activity_json(v_dashboard.period_id, null, v_timezone);
  v_previous_activity := case
    when v_previous_period_id is null then null
    else public.get_ai_period_activity_json(v_previous_period_id, 0, v_timezone)
  end;
  v_vs_previous := public.get_ai_period_vs_previous_json(
    v_dashboard.period_id,
    v_previous_period_id
  );

  v_days_until_salary := public.get_days_until_next_salary(
    v_salary_day,
    current_date,
    v_dashboard.period_start_date
  );
  v_days_in_period := greatest(1, (current_date - v_dashboard.period_start_date) + 1);
  v_next_salary := public.get_next_salary_date(
    v_salary_day,
    current_date,
    v_dashboard.period_start_date
  );

  v_spendable := public.get_spendable_limits_json(
    coalesce(v_dashboard.free_money, 0),
    coalesce(v_dashboard.today_ordinary_expenses_total, 0),
    v_days_until_salary
  ) || jsonb_build_object(
    'days_until_next_salary', v_days_until_salary,
    'days_in_period', v_days_in_period,
    'next_salary_date', v_next_salary,
    'salary_day_of_month', v_salary_day
  );

  v_today_activity := jsonb_build_object(
    'budget_at_day_start', coalesce((v_spendable->>'today_budget_at_day_start')::numeric, 0),
    'spent_today_ordinary', coalesce(v_dashboard.today_ordinary_expenses_total, 0),
    'remaining_today', coalesce((v_spendable->>'today_spendable')::numeric, 0),
    'free_money_after_today_spending', coalesce(v_dashboard.free_money, 0),
    'summary', 'remaining_today — остаток на сегодня («Можно сегодня»). Уже уменьшен на spent_today_ordinary. Новая обычная трата сегодня уменьшит remaining_today и free_money_after_today_spending.'
  );

  return jsonb_build_object(
    'has_active_period', true,
    'timezone', v_timezone,
    'definitions', v_definitions,
    'business_rules', v_business_rules,
    'period', jsonb_build_object(
      'id', v_dashboard.period_id,
      'title', v_dashboard.period_title,
      'start_date', v_dashboard.period_start_date,
      'days_in_period', v_days_in_period,
      'days_until_next_salary', v_days_until_salary,
      'next_salary_date', v_next_salary,
      'salary_day_of_month', v_salary_day
    ),
    'money', jsonb_build_object(
      'opening_balance', coalesce(v_dashboard.opening_balance, 0),
      'current_balance', coalesce(v_dashboard.current_balance, 0),
      'income_total', coalesce(v_dashboard.income_total, 0),
      'ordinary_expenses_total', coalesce(v_dashboard.ordinary_expenses_total, 0),
      'free_money', coalesce(v_dashboard.free_money, 0),
      'safety_buffer', v_safety_buffer,
      'piggy_bank_balance', coalesce(v_dashboard.piggy_bank_balance, 0),
      'piggy_bank_deposits_total', coalesce(v_dashboard.piggy_bank_deposits_total, 0),
      'piggy_bank_withdrawals_total', coalesce(v_dashboard.piggy_bank_withdrawals_total, 0),
      'savings_goals_deposits_total', coalesce(v_dashboard.savings_goals_deposits_total, 0),
      'savings_goals_withdrawals_total', coalesce(v_dashboard.savings_goals_withdrawals_total, 0)
    ),
    'obligations_summary', jsonb_build_object(
      'planned_total', coalesce(v_dashboard.obligations_planned_total, 0),
      'paid_total', coalesce(v_dashboard.obligations_paid_total, 0),
      'remaining_total', coalesce(v_dashboard.obligations_remaining_total, 0)
    ),
    'spendable', v_spendable,
    'today_activity', v_today_activity,
    'user_catalogs', coalesce(v_user_catalogs, '{}'::jsonb),
    'obligations', coalesce(v_obligations, '[]'::jsonb),
    'periods_comparison', coalesce(v_comparison, '[]'::jsonb),
    'current_period_activity', coalesce(v_current_activity, '{}'::jsonb),
    'previous_period_activity', case
      when v_previous_period_id is null then null
      else coalesce(v_previous_activity, '{}'::jsonb)
        || jsonb_build_object(
          'period_id', v_previous_period_id,
          'period_title', v_previous_period_title
        )
    end,
    'vs_previous_period', coalesce(v_vs_previous, '{}'::jsonb),
    'dashboard', to_jsonb(v_dashboard)
  );
end;
$function$;
