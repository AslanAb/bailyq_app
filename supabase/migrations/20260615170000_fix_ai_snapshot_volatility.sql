-- get_ai_financial_snapshot writes timezone to financial_settings, so it must be VOLATILE.
-- The previous STABLE definition failed with: UPDATE is not allowed in a non-volatile function.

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
  v_previous_period_id uuid;
  v_previous_period_title text;
  v_current_activity jsonb;
  v_previous_activity jsonb;
  v_vs_previous jsonb;
  v_user_catalogs jsonb;
  v_definitions jsonb := jsonb_build_object(
    'current_balance', 'Текущий баланс за отчётный период (доходы минус все расходы периода плюс opening_balance).',
    'free_money', 'Свободные деньги до следующей зарплаты на ВЕСЬ оставшийся период. Это НЕ лимит на сегодня.',
    'today_spendable', 'Сколько можно потратить СЕГОДНЯ на обычные расходы. Та же цифра, что на главном экране Bailyq.',
    'next_days_spendable', 'Рекомендуемый лимит на каждый из следующих дней до зарплаты (не включая сегодня).',
    'recorded_at_local_time', 'Локальное время записи операции (HH:MM) в timezone пользователя.',
    'recorded_hour_local', 'Час записи операции в локальном часовом поясе.',
    'user_catalogs', 'Справочник категорий, типов и обязательных платежей пользователя + привычки оплаты.',
    'obligation_payment_habits', 'Когда пользователь обычно платит обязательства: типичный день месяца, день недели, час.',
    'transactions', 'Все операции текущего отчётного периода (без обрезки).'
  );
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
    'salary_day_of_month', v_salary_day,
    'today_ordinary_expenses_total', coalesce(v_dashboard.today_ordinary_expenses_total, 0)
  );

  return jsonb_build_object(
    'has_active_period', true,
    'timezone', v_timezone,
    'definitions', v_definitions,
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
