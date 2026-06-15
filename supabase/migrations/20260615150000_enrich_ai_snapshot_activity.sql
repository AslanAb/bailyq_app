-- Enrich AI financial snapshot with transaction activity, patterns, and period comparisons.

create or replace function public.get_ai_weekday_label_ru(p_dow int)
returns text
language sql
immutable
set search_path to 'public'
as $$
  select case p_dow
    when 0 then 'воскресенье'
    when 1 then 'понедельник'
    when 2 then 'вторник'
    when 3 then 'среда'
    when 4 then 'четверг'
    when 5 then 'пятница'
    when 6 then 'суббота'
    else 'неизвестно'
  end;
$$;

create or replace function public.get_ai_period_activity_json(
  p_period_id uuid,
  p_transaction_limit int default 80
)
returns jsonb
language plpgsql
stable
security invoker
set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_tx_count int;
  v_limit int := greatest(coalesce(p_transaction_limit, 80), 0);
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (
    select 1
    from public.reporting_periods rp
    where rp.id = p_period_id
      and rp.user_id = v_user_id
  ) then
    return null;
  end if;

  select count(*)
  into v_tx_count
  from public.transactions t
  where t.user_id = v_user_id
    and t.period_id = p_period_id;

  return jsonb_build_object(
    'transactions_total_count', v_tx_count,
    'transactions_included', least(v_tx_count, v_limit),
    'transactions_truncated', v_tx_count > v_limit,
    'transactions',
      case
        when v_limit = 0 then '[]'::jsonb
        else coalesce((
          select jsonb_agg(to_jsonb(row) order by row.transaction_date desc, row.recorded_at desc)
          from (
            select
              t.id,
              t.type,
              t.amount,
              t.transaction_date,
              t.created_at as recorded_at,
              to_char(t.created_at at time zone 'UTC', 'HH24:MI') as recorded_at_utc_time,
              extract(hour from t.created_at)::int as recorded_hour_utc,
              coalesce(
                nullif(trim(o.name), ''),
                nullif(trim(c.name), ''),
                nullif(trim(t.title), ''),
                case when t.type = 'income' then 'Доход' else 'Расход' end
              ) as title,
              nullif(trim(c.name), '') as category_name,
              nullif(trim(o.name), '') as obligation_name,
              nullif(trim(t.comment), '') as comment,
              (t.type = 'expense' and t.category_id is not null) as is_ordinary_expense,
              (t.type = 'expense' and t.obligation_id is not null) as is_obligation_expense
            from public.transactions t
            left join public.categories c on c.id = t.category_id
            left join public.obligations o on o.id = t.obligation_id
            where t.user_id = v_user_id
              and t.period_id = p_period_id
            order by t.transaction_date desc, t.created_at desc
            limit v_limit
          ) row
        ), '[]'::jsonb)
      end,
    'noted_transactions', coalesce((
      select jsonb_agg(to_jsonb(row) order by row.transaction_date desc, row.recorded_at desc)
      from (
        select
          t.id,
          t.type,
          t.amount,
          t.transaction_date,
          t.created_at as recorded_at,
          to_char(t.created_at at time zone 'UTC', 'HH24:MI') as recorded_at_utc_time,
          coalesce(
            nullif(trim(o.name), ''),
            nullif(trim(c.name), ''),
            nullif(trim(t.title), ''),
            case when t.type = 'income' then 'Доход' else 'Расход' end
          ) as title,
          nullif(trim(t.comment), '') as comment
        from public.transactions t
        left join public.categories c on c.id = t.category_id
        left join public.obligations o on o.id = t.obligation_id
        where t.user_id = v_user_id
          and t.period_id = p_period_id
          and nullif(trim(t.comment), '') is not null
        order by t.transaction_date desc, t.created_at desc
        limit 30
      ) row
    ), '[]'::jsonb),
    'category_expenses', coalesce((
      select jsonb_agg(to_jsonb(row) order by row.amount desc)
      from (
        select
          coalesce(
            nullif(trim(o.name), ''),
            nullif(trim(c.name), ''),
            nullif(trim(t.title), ''),
            'Прочее'
          ) as name,
          (t.obligation_id is not null) as is_obligation,
          sum(t.amount) as amount,
          round(
            sum(t.amount) * 100.0
            / nullif((
              select sum(t2.amount)
              from public.transactions t2
              where t2.user_id = v_user_id
                and t2.period_id = p_period_id
                and t2.type = 'expense'
            ), 0),
            1
          ) as share_pct
        from public.transactions t
        left join public.categories c on c.id = t.category_id
        left join public.obligations o on o.id = t.obligation_id
        where t.user_id = v_user_id
          and t.period_id = p_period_id
          and t.type = 'expense'
        group by 1, 2
      ) row
    ), '[]'::jsonb),
    'category_incomes', coalesce((
      select jsonb_agg(to_jsonb(row) order by row.amount desc)
      from (
        select
          coalesce(nullif(trim(c.name), ''), nullif(trim(t.title), ''), 'Доход') as name,
          sum(t.amount) as amount,
          round(
            sum(t.amount) * 100.0
            / nullif((
              select sum(t2.amount)
              from public.transactions t2
              where t2.user_id = v_user_id
                and t2.period_id = p_period_id
                and t2.type = 'income'
            ), 0),
            1
          ) as share_pct
        from public.transactions t
        left join public.categories c on c.id = t.category_id
        where t.user_id = v_user_id
          and t.period_id = p_period_id
          and t.type = 'income'
        group by 1
      ) row
    ), '[]'::jsonb),
    'daily_totals', coalesce((
      select jsonb_agg(to_jsonb(row) order by row.date asc)
      from (
        select
          t.transaction_date as date,
          coalesce(sum(t.amount) filter (where t.type = 'expense'), 0) as expense_total,
          coalesce(sum(t.amount) filter (where t.type = 'income'), 0) as income_total,
          count(*) filter (where t.type = 'expense') as expense_count,
          count(*) filter (where t.type = 'income') as income_count
        from public.transactions t
        where t.user_id = v_user_id
          and t.period_id = p_period_id
        group by t.transaction_date
      ) row
    ), '[]'::jsonb),
    'spending_by_weekday', coalesce((
      select jsonb_agg(to_jsonb(row) order by row.weekday asc)
      from (
        select
          extract(dow from t.transaction_date)::int as weekday,
          public.get_ai_weekday_label_ru(extract(dow from t.transaction_date)::int) as weekday_label,
          sum(t.amount) as expense_total,
          count(*) as transaction_count
        from public.transactions t
        where t.user_id = v_user_id
          and t.period_id = p_period_id
          and t.type = 'expense'
        group by 1, 2
      ) row
    ), '[]'::jsonb),
    'spending_by_hour_utc', coalesce((
      select jsonb_agg(to_jsonb(row) order by row.hour asc)
      from (
        select
          extract(hour from t.created_at)::int as hour,
          sum(t.amount) as expense_total,
          count(*) as transaction_count
        from public.transactions t
        where t.user_id = v_user_id
          and t.period_id = p_period_id
          and t.type = 'expense'
        group by 1
      ) row
    ), '[]'::jsonb),
    'top_expenses', coalesce((
      select jsonb_agg(to_jsonb(row) order by row.amount desc)
      from (
        select
          t.id,
          t.amount,
          t.transaction_date as date,
          t.created_at as recorded_at,
          coalesce(
            nullif(trim(o.name), ''),
            nullif(trim(c.name), ''),
            nullif(trim(t.title), ''),
            'Расход'
          ) as title,
          nullif(trim(t.comment), '') as comment
        from public.transactions t
        left join public.categories c on c.id = t.category_id
        left join public.obligations o on o.id = t.obligation_id
        where t.user_id = v_user_id
          and t.period_id = p_period_id
          and t.type = 'expense'
        order by t.amount desc, t.transaction_date desc
        limit 8
      ) row
    ), '[]'::jsonb),
    'top_incomes', coalesce((
      select jsonb_agg(to_jsonb(row) order by row.amount desc)
      from (
        select
          t.id,
          t.amount,
          t.transaction_date as date,
          t.created_at as recorded_at,
          coalesce(nullif(trim(c.name), ''), nullif(trim(t.title), ''), 'Доход') as title,
          nullif(trim(t.comment), '') as comment
        from public.transactions t
        left join public.categories c on c.id = t.category_id
        where t.user_id = v_user_id
          and t.period_id = p_period_id
          and t.type = 'income'
        order by t.amount desc, t.transaction_date desc
        limit 8
      ) row
    ), '[]'::jsonb),
    'piggy_bank_movements', coalesce((
      select jsonb_agg(to_jsonb(row) order by row.created_at desc)
      from (
        select
          pbm.movement_type,
          pbm.amount,
          pbm.created_at
        from public.piggy_bank_movements pbm
        where pbm.user_id = v_user_id
          and pbm.period_id = p_period_id
        order by pbm.created_at desc
        limit 20
      ) row
    ), '[]'::jsonb),
    'savings_goal_movements', coalesce((
      select jsonb_agg(to_jsonb(row) order by row.created_at desc)
      from (
        select
          sg.name as goal_name,
          sgm.movement_type,
          sgm.amount,
          sgm.created_at
        from public.savings_goal_movements sgm
        join public.savings_goals sg on sg.id = sgm.goal_id
        where sgm.user_id = v_user_id
          and sgm.period_id = p_period_id
        order by sgm.created_at desc
        limit 20
      ) row
    ), '[]'::jsonb)
  );
end;
$function$;

create or replace function public.get_ai_period_vs_previous_json(
  p_current_period_id uuid,
  p_previous_period_id uuid
)
returns jsonb
language plpgsql
stable
security invoker
set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_current record;
  v_previous record;
  v_insights jsonb := '[]'::jsonb;
  v_category_changes jsonb := '[]'::jsonb;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  if p_previous_period_id is null then
    return jsonb_build_object(
      'has_previous_period', false,
      'period_insights', '[]'::jsonb,
      'category_expense_changes', '[]'::jsonb
    );
  end if;

  select *
  into v_current
  from public.get_periods_comparison(24) c
  where c.period_id = p_current_period_id
  limit 1;

  select *
  into v_previous
  from public.get_periods_comparison(24) c
  where c.period_id = p_previous_period_id
  limit 1;

  if v_current.period_id is null or v_previous.period_id is null then
    return jsonb_build_object(
      'has_previous_period', false,
      'period_insights', '[]'::jsonb,
      'category_expense_changes', '[]'::jsonb
    );
  end if;

  v_insights := jsonb_build_array(
    jsonb_build_object(
      'metric', 'Доходы',
      'current_value', coalesce(v_current.income_total, 0),
      'previous_value', coalesce(v_previous.income_total, 0),
      'change_pct', case
        when coalesce(v_previous.income_total, 0) = 0 then null
        else round(
          ((coalesce(v_current.income_total, 0) - coalesce(v_previous.income_total, 0))
            / coalesce(v_previous.income_total, 0)) * 100,
          1
        )
      end
    ),
    jsonb_build_object(
      'metric', 'Расходы',
      'current_value', coalesce(v_current.total_expenses, 0),
      'previous_value', coalesce(v_previous.total_expenses, 0),
      'change_pct', case
        when coalesce(v_previous.total_expenses, 0) = 0 then null
        else round(
          ((coalesce(v_current.total_expenses, 0) - coalesce(v_previous.total_expenses, 0))
            / coalesce(v_previous.total_expenses, 0)) * 100,
          1
        )
      end
    ),
    jsonb_build_object(
      'metric', 'Обычные расходы',
      'current_value', coalesce(v_current.ordinary_expenses_total, 0),
      'previous_value', coalesce(v_previous.ordinary_expenses_total, 0),
      'change_pct', case
        when coalesce(v_previous.ordinary_expenses_total, 0) = 0 then null
        else round(
          ((coalesce(v_current.ordinary_expenses_total, 0) - coalesce(v_previous.ordinary_expenses_total, 0))
            / coalesce(v_previous.ordinary_expenses_total, 0)) * 100,
          1
        )
      end
    ),
    jsonb_build_object(
      'metric', 'Обязательные платежи',
      'current_value', coalesce(v_current.obligations_paid_total, 0),
      'previous_value', coalesce(v_previous.obligations_paid_total, 0),
      'change_pct', case
        when coalesce(v_previous.obligations_paid_total, 0) = 0 then null
        else round(
          ((coalesce(v_current.obligations_paid_total, 0) - coalesce(v_previous.obligations_paid_total, 0))
            / coalesce(v_previous.obligations_paid_total, 0)) * 100,
          1
        )
      end
    ),
    jsonb_build_object(
      'metric', 'Чистый результат',
      'current_value', coalesce(v_current.net_change, 0),
      'previous_value', coalesce(v_previous.net_change, 0),
      'change_pct', case
        when coalesce(v_previous.net_change, 0) = 0 then null
        else round(
          ((coalesce(v_current.net_change, 0) - coalesce(v_previous.net_change, 0))
            / abs(coalesce(v_previous.net_change, 0))) * 100,
          1
        )
      end
    ),
    jsonb_build_object(
      'metric', 'Норма сбережений',
      'current_value', coalesce(v_current.savings_rate, 0),
      'previous_value', coalesce(v_previous.savings_rate, 0),
      'change_pct', case
        when coalesce(v_previous.savings_rate, 0) = 0 then null
        else round(
          ((coalesce(v_current.savings_rate, 0) - coalesce(v_previous.savings_rate, 0))
            / coalesce(v_previous.savings_rate, 0)) * 100,
          1
        )
      end
    )
  );

  v_category_changes := coalesce((
    with current_groups as (
      select
        coalesce(
          nullif(trim(o.name), ''),
          nullif(trim(c.name), ''),
          nullif(trim(t.title), ''),
          'Прочее'
        ) as name,
        sum(t.amount) as amount
      from public.transactions t
      left join public.categories c on c.id = t.category_id
      left join public.obligations o on o.id = t.obligation_id
      where t.user_id = v_user_id
        and t.period_id = p_current_period_id
        and t.type = 'expense'
      group by 1
    ),
    previous_groups as (
      select
        coalesce(
          nullif(trim(o.name), ''),
          nullif(trim(c.name), ''),
          nullif(trim(t.title), ''),
          'Прочее'
        ) as name,
        sum(t.amount) as amount
      from public.transactions t
      left join public.categories c on c.id = t.category_id
      left join public.obligations o on o.id = t.obligation_id
      where t.user_id = v_user_id
        and t.period_id = p_previous_period_id
        and t.type = 'expense'
      group by 1
    ),
    merged as (
      select
        coalesce(cg.name, pg.name) as name,
        coalesce(cg.amount, 0) as current_amount,
        coalesce(pg.amount, 0) as previous_amount
      from current_groups cg
      full outer join previous_groups pg on pg.name = cg.name
    )
    select jsonb_agg(to_jsonb(row) order by row.current_amount desc, row.previous_amount desc)
    from (
      select
        name,
        current_amount,
        previous_amount,
        current_amount - previous_amount as delta,
        case
          when previous_amount = 0 then null
          else round(((current_amount - previous_amount) / previous_amount) * 100, 1)
        end as change_pct
      from merged
      where current_amount > 0 or previous_amount > 0
      order by greatest(current_amount, previous_amount) desc
      limit 15
    ) row
  ), '[]'::jsonb);

  return jsonb_build_object(
    'has_previous_period', true,
    'previous_period', jsonb_build_object(
      'id', v_previous.period_id,
      'title', v_previous.period_title,
      'start_date', v_previous.period_start_date,
      'end_date', v_previous.period_end_date,
      'status', v_previous.period_status,
      'income_total', coalesce(v_previous.income_total, 0),
      'total_expenses', coalesce(v_previous.total_expenses, 0),
      'ordinary_expenses_total', coalesce(v_previous.ordinary_expenses_total, 0),
      'obligations_paid_total', coalesce(v_previous.obligations_paid_total, 0),
      'net_change', coalesce(v_previous.net_change, 0),
      'savings_rate', coalesce(v_previous.savings_rate, 0)
    ),
    'period_insights', v_insights,
    'category_expense_changes', v_category_changes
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
  v_previous_period_id uuid;
  v_previous_period_title text;
  v_current_activity jsonb;
  v_previous_activity jsonb;
  v_vs_previous jsonb;
  v_definitions jsonb := jsonb_build_object(
    'current_balance', 'Текущий баланс за отчётный период (доходы минус все расходы периода плюс opening_balance).',
    'free_money', 'Свободные деньги до следующей зарплаты на ВЕСЬ оставшийся период. Это НЕ лимит на сегодня.',
    'today_spendable', 'Сколько можно потратить СЕГОДНЯ на обычные расходы. Та же цифра, что на главном экране Bailyq. Используй для вопросов про траты сегодня.',
    'next_days_spendable', 'Рекомендуемый лимит на каждый из следующих дней до зарплаты (не включая сегодня).',
    'today_ordinary_expenses_total', 'Сколько уже потрачено сегодня на обычные расходы (категории, не обязательства).',
    'obligations_remaining_total', 'Сумма обязательств, которые ещё не закрыты в текущем периоде.',
    'piggy_bank_balance', 'Деньги в копилке (отложены и уменьшают free_money).',
    'safety_buffer', 'Подушка безопасности из настроек пользователя.',
    'current_period_activity', 'Детальная активность текущего периода: операции, комментарии, категории, паттерны по дням недели и часам (UTC).',
    'previous_period_activity', 'Сводка предыдущего периода без полного списка операций — для сравнения.',
    'vs_previous_period', 'Сравнение текущего и предыдущего периодов по ключевым метрикам и категориям расходов.',
    'periods_comparison', 'Сводка по нескольким последним отчётным периодам (как на экране аналитики).',
    'recorded_at_utc_time', 'Время записи операции в UTC (HH:MM). Для «во сколько тратил» используй это поле.',
    'noted_transactions', 'Операции с комментариями пользователя — важный контекст для анализа привычек.'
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

  select rp.id, rp.title
  into v_previous_period_id, v_previous_period_title
  from public.reporting_periods rp
  where rp.user_id = v_user_id
    and rp.start_date < v_dashboard.period_start_date
  order by rp.start_date desc, rp.created_at desc
  limit 1;

  v_current_activity := public.get_ai_period_activity_json(v_dashboard.period_id, 80);
  v_previous_activity := case
    when v_previous_period_id is null then null
    else public.get_ai_period_activity_json(v_previous_period_id, 0)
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
