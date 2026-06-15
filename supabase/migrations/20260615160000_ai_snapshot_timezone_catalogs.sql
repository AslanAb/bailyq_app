-- AI snapshot: local timezone, all period transactions, user catalogs, obligation payment habits.

alter table public.financial_settings
  add column if not exists timezone text not null default 'Europe/Moscow';

comment on column public.financial_settings.timezone is
  'IANA timezone for AI snapshot local times (e.g. Europe/Moscow).';

create or replace function public.normalize_ai_timezone(p_timezone text)
returns text
language plpgsql
stable
set search_path to 'public'
as $function$
declare
  v_timezone text := nullif(trim(p_timezone), '');
begin
  if v_timezone is null then
    return 'Europe/Moscow';
  end if;

  if exists (
    select 1
    from pg_timezone_names
    where name = v_timezone
  ) then
    return v_timezone;
  end if;

  return 'Europe/Moscow';
end;
$function$;

create or replace function public.get_ai_user_financial_catalogs_json(
  p_active_period_id uuid default null,
  p_timezone text default null
)
returns jsonb
language plpgsql
stable
security invoker
set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_timezone text := public.normalize_ai_timezone(p_timezone);
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  return jsonb_build_object(
    'timezone', v_timezone,
    'expense_categories', coalesce((
      select jsonb_agg(to_jsonb(row) order by row.sort_order nulls last, row.name)
      from (
        select
          c.id,
          c.name,
          c.slug,
          c.icon,
          c.color,
          c.level,
          c.parent_id,
          c.sort_order,
          c.is_active,
          c.created_at
        from public.categories c
        where c.user_id = v_user_id
          and c.type = 'expense'
        order by c.sort_order nulls last, c.name
      ) row
    ), '[]'::jsonb),
    'income_categories', coalesce((
      select jsonb_agg(to_jsonb(row) order by row.sort_order nulls last, row.name)
      from (
        select
          c.id,
          c.name,
          c.slug,
          c.icon,
          c.color,
          c.level,
          c.parent_id,
          c.sort_order,
          c.is_active,
          c.created_at
        from public.categories c
        where c.user_id = v_user_id
          and c.type = 'income'
        order by c.sort_order nulls last, c.name
      ) row
    ), '[]'::jsonb),
    'obligation_types', coalesce((
      select jsonb_agg(to_jsonb(row) order by row.sort_order nulls last, row.name)
      from (
        select
          ot.id,
          ot.name,
          ot.system_key,
          ot.icon,
          ot.color,
          ot.sort_order,
          ot.is_active,
          ot.is_system,
          ot.created_at
        from public.obligation_types ot
        where ot.user_id = v_user_id
        order by ot.sort_order nulls last, ot.name
      ) row
    ), '[]'::jsonb),
    'obligations', coalesce((
      select jsonb_agg(to_jsonb(row) order by row.name)
      from (
        select
          o.id,
          o.name,
          nullif(trim(o.comment), '') as comment,
          o.is_active,
          o.created_at,
          ot.id as obligation_type_id,
          ot.name as obligation_type_name,
          ot.system_key as obligation_type_system_key,
          coalesce(opa.amount, 0) as current_period_planned_amount,
          coalesce((
            select sum(t.amount)
            from public.transactions t
            where t.user_id = v_user_id
              and t.obligation_id = o.id
              and t.type = 'expense'
              and p_active_period_id is not null
              and t.period_id = p_active_period_id
          ), 0) as current_period_paid_amount
        from public.obligations o
        join public.obligation_types ot
          on ot.id = o.obligation_type_id
         and ot.user_id = v_user_id
        left join public.obligation_period_amounts opa
          on opa.obligation_id = o.id
         and opa.user_id = v_user_id
         and opa.period_id = p_active_period_id
        where o.user_id = v_user_id
        order by o.name
      ) row
    ), '[]'::jsonb),
    'obligation_payment_habits', coalesce((
      select jsonb_agg(to_jsonb(row) order by row.name)
      from (
        select
          o.id as obligation_id,
          o.name,
          ot.name as obligation_type_name,
          nullif(trim(o.comment), '') as comment,
          o.is_active,
          stats.payments_count,
          stats.avg_day_of_month,
          stats.typical_day_of_month,
          stats.typical_weekday,
          public.get_ai_weekday_label_ru(stats.typical_weekday) as typical_weekday_label,
          stats.typical_hour_local,
          stats.last_payment_date,
          stats.last_payment_local_time,
          stats.recent_payments
        from public.obligations o
        join public.obligation_types ot
          on ot.id = o.obligation_type_id
         and ot.user_id = v_user_id
        left join lateral (
          select
            count(*) as payments_count,
            round(avg(extract(day from t.transaction_date)), 1) as avg_day_of_month,
            mode() within group (order by extract(day from t.transaction_date)::int) as typical_day_of_month,
            mode() within group (order by extract(dow from t.transaction_date)::int) as typical_weekday,
            mode() within group (
              order by extract(hour from (t.created_at at time zone v_timezone))::int
            ) as typical_hour_local,
            max(t.transaction_date) as last_payment_date,
            (
              select to_char(tx.created_at at time zone v_timezone, 'HH24:MI')
              from public.transactions tx
              where tx.user_id = v_user_id
                and tx.obligation_id = o.id
                and tx.type = 'expense'
              order by tx.transaction_date desc, tx.created_at desc
              limit 1
            ) as last_payment_local_time,
            coalesce((
              select jsonb_agg(to_jsonb(pay) order by pay.transaction_date desc, pay.recorded_at desc)
              from (
                select
                  t2.transaction_date,
                  t2.created_at as recorded_at,
                  to_char(t2.created_at at time zone v_timezone, 'HH24:MI') as local_time,
                  t2.amount,
                  nullif(trim(t2.comment), '') as comment
                from public.transactions t2
                where t2.user_id = v_user_id
                  and t2.obligation_id = o.id
                  and t2.type = 'expense'
                order by t2.transaction_date desc, t2.created_at desc
                limit 8
              ) pay
            ), '[]'::jsonb) as recent_payments
          from public.transactions t
          where t.user_id = v_user_id
            and t.obligation_id = o.id
            and t.type = 'expense'
        ) stats on true
        where o.user_id = v_user_id
        order by o.name
      ) row
    ), '[]'::jsonb)
  );
end;
$function$;

create or replace function public.get_ai_period_activity_json(
  p_period_id uuid,
  p_transaction_limit int default null,
  p_timezone text default null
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
  v_limit int := p_transaction_limit;
  v_timezone text := public.normalize_ai_timezone(p_timezone);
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
    'timezone', v_timezone,
    'transactions_total_count', v_tx_count,
    'transactions_included', case when v_limit is null then v_tx_count else least(v_tx_count, greatest(v_limit, 0)) end,
    'transactions_truncated', case when v_limit is null then false else v_tx_count > greatest(v_limit, 0) end,
    'transactions', coalesce((
      select jsonb_agg(to_jsonb(row) order by row.transaction_date desc, row.recorded_at desc)
      from (
        select
          t.id,
          t.type,
          t.amount,
          t.transaction_date,
          t.created_at as recorded_at,
          to_char(t.created_at at time zone v_timezone, 'HH24:MI') as recorded_at_local_time,
          extract(hour from (t.created_at at time zone v_timezone))::int as recorded_hour_local,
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
        limit case when v_limit is null then null else greatest(v_limit, 0) end
      ) row
    ), '[]'::jsonb),
    'noted_transactions', coalesce((
      select jsonb_agg(to_jsonb(row) order by row.transaction_date desc, row.recorded_at desc)
      from (
        select
          t.id,
          t.type,
          t.amount,
          t.transaction_date,
          t.created_at as recorded_at,
          to_char(t.created_at at time zone v_timezone, 'HH24:MI') as recorded_at_local_time,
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
    'spending_by_hour_local', coalesce((
      select jsonb_agg(to_jsonb(row) order by row.hour asc)
      from (
        select
          extract(hour from (t.created_at at time zone v_timezone))::int as hour,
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
          to_char(t.created_at at time zone v_timezone, 'HH24:MI') as recorded_at_local_time,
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
          to_char(t.created_at at time zone v_timezone, 'HH24:MI') as recorded_at_local_time,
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
          pbm.created_at,
          to_char(pbm.created_at at time zone v_timezone, 'HH24:MI') as local_time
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
          sgm.created_at,
          to_char(sgm.created_at at time zone v_timezone, 'HH24:MI') as local_time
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
