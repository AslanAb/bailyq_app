-- Enrich AI financial snapshot with Bailyq spendable logic (same as home screen).

create or replace function public.get_salary_date_in_month(
  p_year int,
  p_month int,
  p_salary_day int
)
returns date
language sql
immutable
set search_path to 'public'
as $$
  select make_date(
    p_year,
    p_month,
    least(
      p_salary_day,
      extract(
        day from (
          date_trunc('month', make_date(p_year, p_month, 1))
          + interval '1 month - 1 day'
        )
      )::int
    )
  );
$$;

create or replace function public.get_first_salary_date_after(
  p_from date,
  p_salary_day int
)
returns date
language plpgsql
immutable
set search_path to 'public'
as $function$
declare
  v_year int := extract(year from p_from)::int;
  v_month int := extract(month from p_from)::int;
  v_candidate date;
begin
  v_candidate := public.get_salary_date_in_month(v_year, v_month, p_salary_day);

  if v_candidate <= p_from then
    if v_month = 12 then
      v_year := v_year + 1;
      v_month := 1;
    else
      v_month := v_month + 1;
    end if;

    v_candidate := public.get_salary_date_in_month(v_year, v_month, p_salary_day);
  end if;

  return v_candidate;
end;
$function$;

create or replace function public.get_next_salary_date(
  p_salary_day int,
  p_from date default current_date,
  p_period_start date default null
)
returns date
language plpgsql
stable
set search_path to 'public'
as $function$
declare
  v_candidate date;
  v_year int;
  v_month int;
begin
  p_from := coalesce(p_from, current_date);

  if p_period_start is not null then
    if p_period_start <= public.get_salary_date_in_month(
      extract(year from p_period_start)::int,
      extract(month from p_period_start)::int,
      p_salary_day
    ) then
      v_year := extract(year from p_period_start)::int;
      v_month := extract(month from p_period_start)::int;

      if v_month = 12 then
        v_year := v_year + 1;
        v_month := 1;
      else
        v_month := v_month + 1;
      end if;

      v_candidate := public.get_salary_date_in_month(v_year, v_month, p_salary_day);
    else
      v_candidate := public.get_first_salary_date_after(p_period_start, p_salary_day);
    end if;
  else
    v_candidate := public.get_first_salary_date_after(p_from, p_salary_day);
  end if;

  while v_candidate <= p_from loop
    v_year := extract(year from v_candidate)::int;
    v_month := extract(month from v_candidate)::int;

    if v_month = 12 then
      v_year := v_year + 1;
      v_month := 1;
    else
      v_month := v_month + 1;
    end if;

    v_candidate := public.get_salary_date_in_month(v_year, v_month, p_salary_day);
  end loop;

  return v_candidate;
end;
$function$;

create or replace function public.get_days_until_next_salary(
  p_salary_day int,
  p_from date default current_date,
  p_period_start date default null
)
returns int
language sql
stable
set search_path to 'public'
as $$
  select greatest(
    1,
    (public.get_next_salary_date(p_salary_day, p_from, p_period_start) - p_from)::int
  );
$$;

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
      'today_spendable', 0,
      'next_days_spendable', 0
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
      'today_spendable', v_today_spendable,
      'next_days_spendable', 0
    );
  end if;

  v_free_for_next := greatest(0, p_free_money - v_today_spendable);
  v_next_days := floor(v_free_for_next / (p_days_until_next_salary - 1));

  return jsonb_build_object(
    'today_spendable', v_today_spendable,
    'next_days_spendable', v_next_days
  );
end;
$function$;

create or replace function public.get_ai_financial_snapshot()
returns jsonb
language plpgsql
stable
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
  v_days_until_salary int;
  v_days_in_period int;
  v_next_salary date;
  v_spendable jsonb;
  v_definitions jsonb := jsonb_build_object(
    'current_balance', 'Текущий баланс за отчётный период (доходы минус все расходы периода плюс opening_balance).',
    'free_money', 'Свободные деньги до следующей зарплаты на ВЕСЬ оставшийся период. Это НЕ лимит на сегодня.',
    'today_spendable', 'Сколько можно потратить СЕГОДНЯ на обычные расходы. Та же цифра, что на главном экране Bailyq. Используй для вопросов про траты сегодня.',
    'next_days_spendable', 'Рекомендуемый лимит на каждый из следующих дней до зарплаты (не включая сегодня).',
    'today_ordinary_expenses_total', 'Сколько уже потрачено сегодня на обычные расходы (категории, не обязательства).',
    'obligations_remaining_total', 'Сумма обязательств, которые ещё не закрыты в текущем периоде.',
    'piggy_bank_balance', 'Деньги в копилке (отложены и уменьшают free_money).',
    'safety_buffer', 'Подушка безопасности из настроек пользователя.'
  );
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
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

  select
    coalesce(fs.salary_day_of_month, 10),
    coalesce(fs.safety_buffer, 0)
  into v_salary_day, v_safety_buffer
  from public.financial_settings fs
  where fs.user_id = v_user_id;

  if v_dashboard.period_id is null then
    return jsonb_build_object(
      'has_active_period', false,
      'definitions', v_definitions,
      'obligations', coalesce(v_obligations, '[]'::jsonb),
      'periods_comparison', coalesce(v_comparison, '[]'::jsonb)
    );
  end if;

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
    'obligations', coalesce(v_obligations, '[]'::jsonb),
    'periods_comparison', coalesce(v_comparison, '[]'::jsonb),
    'dashboard', to_jsonb(v_dashboard)
  );
end;
$function$;
