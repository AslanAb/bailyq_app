-- Use the user's local calendar date for "today" metrics instead of UTC current_date.

create or replace function public.get_user_local_date(p_timezone text)
returns date
language sql
stable
set search_path to 'public'
as $$
  select (now() at time zone public.normalize_ai_timezone(p_timezone))::date;
$$;

drop function if exists public.get_active_period_dashboard();

create function public.get_active_period_dashboard(p_local_date date default null)
returns table(
  period_id uuid,
  period_title text,
  period_start_date date,
  opening_balance numeric,
  current_balance numeric,
  income_total numeric,
  ordinary_expenses_total numeric,
  today_ordinary_expenses_total numeric,
  obligations_planned_total numeric,
  obligations_paid_total numeric,
  obligations_remaining_total numeric,
  piggy_bank_balance numeric,
  piggy_bank_deposits_total numeric,
  piggy_bank_withdrawals_total numeric,
  savings_goals_deposits_total numeric,
  savings_goals_withdrawals_total numeric,
  free_money numeric
)
language plpgsql
stable
set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_period public.reporting_periods%rowtype;
  v_today date := coalesce(p_local_date, current_date);
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select *
  into v_period
  from public.reporting_periods rp
  where rp.user_id = v_user_id
    and rp.status = 'active'
  order by rp.start_date desc, rp.created_at desc
  limit 1;

  if v_period.id is null then
    return;
  end if;

  return query
  with opening as (
    select
      coalesce(sum(case when t.type = 'income' then t.amount else -t.amount end), 0) as opening_balance
    from public.transactions t
    where t.user_id = v_user_id
      and t.transaction_date < v_period.start_date
  ), tx as (
    select
      coalesce(sum(case when t.type = 'income' then t.amount else 0 end), 0) as income_total,
      coalesce(sum(case when t.type = 'expense' and t.category_id is not null then t.amount else 0 end), 0) as ordinary_expenses_total,
      coalesce(sum(case when t.type = 'expense' and t.category_id is not null and t.transaction_date = v_today then t.amount else 0 end), 0) as today_ordinary_expenses_total,
      coalesce(sum(case when t.type = 'expense' and t.obligation_id is not null then t.amount else 0 end), 0) as obligations_paid_total,
      coalesce(sum(case when t.type = 'income' then t.amount else -t.amount end), 0) as period_balance
    from public.transactions t
    where t.user_id = v_user_id
      and t.period_id = v_period.id
  ), obligation_status as (
    select
      o.id as obligation_id,
      coalesce(opa.amount, 0) as planned_amount,
      coalesce(sum(t.amount) filter (where t.type = 'expense'), 0) as paid_amount
    from public.obligations o
    join public.obligation_types ot
      on ot.id = o.obligation_type_id
     and ot.user_id = v_user_id
     and ot.is_active = true
    join public.obligation_period_amounts opa
      on opa.obligation_id = o.id
     and opa.period_id = v_period.id
     and opa.user_id = v_user_id
    left join public.transactions t
      on t.obligation_id = o.id
     and t.period_id = v_period.id
     and t.user_id = v_user_id
    where o.user_id = v_user_id
      and o.is_active = true
    group by o.id, opa.amount
  ), planned as (
    select
      coalesce(sum(planned_amount), 0) as obligations_planned_total,
      coalesce(sum(greatest(planned_amount - paid_amount, 0)), 0) as obligations_remaining_total
    from obligation_status
  ), piggy as (
    select
      coalesce(sum(case when pbm.movement_type = 'deposit' then pbm.amount else -pbm.amount end), 0) as balance,
      coalesce(sum(case when pbm.period_id = v_period.id and pbm.movement_type = 'deposit' then pbm.amount else 0 end), 0) as deposits_total,
      coalesce(sum(case when pbm.period_id = v_period.id and pbm.movement_type = 'withdrawal' then pbm.amount else 0 end), 0) as withdrawals_total
    from public.piggy_bank_movements pbm
    where pbm.user_id = v_user_id
  ), savings_movements as (
    select
      coalesce(sum(case when sgm.period_id = v_period.id and sgm.movement_type = 'deposit' then sgm.amount else 0 end), 0) as deposits_total,
      coalesce(sum(case when sgm.period_id = v_period.id and sgm.movement_type = 'withdrawal' then sgm.amount else 0 end), 0) as withdrawals_total
    from public.savings_goal_movements sgm
    where sgm.user_id = v_user_id
  ), savings as (
    select coalesce(sum(sg.saved_amount), 0) as savings_goals_total
    from public.savings_goals sg
    where sg.user_id = v_user_id
      and sg.is_active = true
  )
  select
    v_period.id,
    v_period.title,
    v_period.start_date,
    opening.opening_balance,
    opening.opening_balance + tx.period_balance,
    tx.income_total,
    tx.ordinary_expenses_total,
    tx.today_ordinary_expenses_total,
    planned.obligations_planned_total,
    tx.obligations_paid_total,
    planned.obligations_remaining_total,
    greatest(piggy.balance, 0),
    piggy.deposits_total,
    piggy.withdrawals_total,
    savings_movements.deposits_total,
    savings_movements.withdrawals_total,
    greatest(
      opening.opening_balance + tx.period_balance
        - planned.obligations_remaining_total
        - greatest(piggy.balance, 0)
        - savings.savings_goals_total,
      0
    )
  from opening, tx, planned, piggy, savings_movements, savings;
end;
$function$;

drop function if exists public.get_period_dashboard(uuid);

create function public.get_period_dashboard(
  p_period_id uuid,
  p_local_date date default null
)
returns table(
  period_id uuid,
  period_title text,
  period_start_date date,
  period_end_date date,
  period_status text,
  opening_balance numeric,
  current_balance numeric,
  income_total numeric,
  ordinary_expenses_total numeric,
  today_ordinary_expenses_total numeric,
  obligations_planned_total numeric,
  obligations_paid_total numeric,
  obligations_remaining_total numeric,
  piggy_bank_balance numeric,
  piggy_bank_deposits_total numeric,
  piggy_bank_withdrawals_total numeric,
  savings_goals_deposits_total numeric,
  savings_goals_withdrawals_total numeric,
  free_money numeric
)
language plpgsql
stable
security invoker
set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_period public.reporting_periods%rowtype;
  v_today date := coalesce(p_local_date, current_date);
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select *
  into v_period
  from public.reporting_periods rp
  where rp.id = p_period_id
    and rp.user_id = v_user_id;

  if v_period.id is null then
    return;
  end if;

  return query
  with opening as (
    select
      coalesce(sum(case when t.type = 'income' then t.amount else -t.amount end), 0) as opening_balance
    from public.transactions t
    where t.user_id = v_user_id
      and t.transaction_date < v_period.start_date
  ), tx as (
    select
      coalesce(sum(case when t.type = 'income' then t.amount else 0 end), 0) as income_total,
      coalesce(sum(case when t.type = 'expense' and t.category_id is not null then t.amount else 0 end), 0) as ordinary_expenses_total,
      coalesce(
        sum(
          case
            when t.type = 'expense'
              and t.category_id is not null
              and v_period.status = 'active'
              and t.transaction_date = v_today
            then t.amount
            else 0
          end
        ),
        0
      ) as today_ordinary_expenses_total,
      coalesce(sum(case when t.type = 'expense' and t.obligation_id is not null then t.amount else 0 end), 0) as obligations_paid_total,
      coalesce(sum(case when t.type = 'income' then t.amount else -t.amount end), 0) as period_balance
    from public.transactions t
    where t.user_id = v_user_id
      and t.period_id = v_period.id
  ), obligation_status as (
    select
      o.id as obligation_id,
      coalesce(opa.amount, 0) as planned_amount,
      coalesce(sum(t.amount) filter (where t.type = 'expense'), 0) as paid_amount
    from public.obligations o
    join public.obligation_types ot
      on ot.id = o.obligation_type_id
     and ot.user_id = v_user_id
     and ot.is_active = true
    join public.obligation_period_amounts opa
      on opa.obligation_id = o.id
     and opa.period_id = v_period.id
     and opa.user_id = v_user_id
    left join public.transactions t
      on t.obligation_id = o.id
     and t.period_id = v_period.id
     and t.user_id = v_user_id
    where o.user_id = v_user_id
      and o.is_active = true
    group by o.id, opa.amount
  ), planned as (
    select
      coalesce(sum(planned_amount), 0) as obligations_planned_total,
      coalesce(sum(greatest(planned_amount - paid_amount, 0)), 0) as obligations_remaining_total
    from obligation_status
  ), piggy as (
    select
      coalesce(sum(case when pbm.movement_type = 'deposit' then pbm.amount else -pbm.amount end), 0) as balance,
      coalesce(sum(case when pbm.period_id = v_period.id and pbm.movement_type = 'deposit' then pbm.amount else 0 end), 0) as deposits_total,
      coalesce(sum(case when pbm.period_id = v_period.id and pbm.movement_type = 'withdrawal' then pbm.amount else 0 end), 0) as withdrawals_total
    from public.piggy_bank_movements pbm
    where pbm.user_id = v_user_id
  ), savings_movements as (
    select
      coalesce(sum(case when sgm.period_id = v_period.id and sgm.movement_type = 'deposit' then sgm.amount else 0 end), 0) as deposits_total,
      coalesce(sum(case when sgm.period_id = v_period.id and sgm.movement_type = 'withdrawal' then sgm.amount else 0 end), 0) as withdrawals_total
    from public.savings_goal_movements sgm
    where sgm.user_id = v_user_id
  ), savings as (
    select
      coalesce(sum(sg.saved_amount), 0) as savings_goals_total
    from public.savings_goals sg
    where sg.user_id = v_user_id
      and sg.is_active = true
  )
  select
    v_period.id,
    v_period.title,
    v_period.start_date,
    v_period.end_date,
    v_period.status,
    opening.opening_balance,
    opening.opening_balance + tx.period_balance,
    tx.income_total,
    tx.ordinary_expenses_total,
    tx.today_ordinary_expenses_total,
    planned.obligations_planned_total,
    tx.obligations_paid_total,
    planned.obligations_remaining_total,
    greatest(piggy.balance, 0),
    piggy.deposits_total,
    piggy.withdrawals_total,
    savings_movements.deposits_total,
    savings_movements.withdrawals_total,
    greatest(
      opening.opening_balance + tx.period_balance
        - planned.obligations_remaining_total
        - greatest(piggy.balance, 0)
        - savings.savings_goals_total,
      0
    )
  from opening, tx, planned, piggy, savings_movements, savings;
end;
$function$;

drop function if exists public.start_reporting_period(date);

create or replace function public.start_reporting_period(
  p_start_date date,
  p_local_date date default null
)
returns public.reporting_periods
language plpgsql
set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_active public.reporting_periods%rowtype;
  v_new_period public.reporting_periods%rowtype;
  v_today date := coalesce(p_local_date, current_date);
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  if p_start_date is null then
    raise exception 'Укажите дату начала отчётного периода.';
  end if;

  if p_start_date > v_today then
    raise exception 'Отчётный период нельзя начать в будущем.';
  end if;

  select *
  into v_active
  from public.reporting_periods rp
  where rp.user_id = v_user_id
    and rp.status = 'active'
  order by rp.start_date desc, rp.created_at desc
  limit 1;

  if v_active.id is not null then
    if p_start_date <= v_active.start_date then
      raise exception 'Новый отчётный период должен начинаться позже текущего.';
    end if;

    update public.reporting_periods
    set
      status = 'closed',
      end_date = p_start_date - 1,
      updated_at = now()
    where id = v_active.id;
  end if;

  insert into public.reporting_periods (
    user_id,
    title,
    start_date,
    end_date,
    status
  )
  values (
    v_user_id,
    public.format_reporting_period_title(p_start_date),
    p_start_date,
    null,
    'active'
  )
  returning * into v_new_period;

  with resolved_periods as (
    select
      t.id as transaction_id,
      t.obligation_id,
      t.amount,
      (
        select rp.id
        from public.reporting_periods rp
        where rp.user_id = v_user_id
          and t.transaction_date >= rp.start_date
          and (rp.end_date is null or t.transaction_date <= rp.end_date)
        order by rp.start_date desc, rp.created_at desc
        limit 1
      ) as resolved_period_id
    from public.transactions t
    where t.user_id = v_user_id
      and t.type = 'expense'
      and t.obligation_id is not null
  ), required_amounts as (
    select
      v_user_id as user_id,
      obligation_id,
      resolved_period_id as period_id,
      sum(amount) as required_amount
    from resolved_periods
    where resolved_period_id is not null
    group by obligation_id, resolved_period_id
  )
  insert into public.obligation_period_amounts (
    user_id,
    obligation_id,
    period_id,
    amount
  )
  select
    user_id,
    obligation_id,
    period_id,
    required_amount
  from required_amounts
  on conflict (obligation_id, period_id) do update
  set
    amount = greatest(public.obligation_period_amounts.amount, excluded.amount),
    updated_at = now();

  with resolved_periods as (
    select
      t.id as transaction_id,
      (
        select rp.id
        from public.reporting_periods rp
        where rp.user_id = v_user_id
          and t.transaction_date >= rp.start_date
          and (rp.end_date is null or t.transaction_date <= rp.end_date)
        order by rp.start_date desc, rp.created_at desc
        limit 1
      ) as resolved_period_id
    from public.transactions t
    where t.user_id = v_user_id
  )
  update public.transactions t
  set
    period_id = resolved_periods.resolved_period_id,
    updated_at = now()
  from resolved_periods
  where t.id = resolved_periods.transaction_id
    and t.period_id is distinct from resolved_periods.resolved_period_id;

  return v_new_period;
end;
$function$;

drop function if exists public.update_active_reporting_period_start_date(date);

create or replace function public.update_active_reporting_period_start_date(
  p_start_date date,
  p_local_date date default null
)
returns public.reporting_periods
language plpgsql
set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_active public.reporting_periods%rowtype;
  v_previous public.reporting_periods%rowtype;
  v_updated_active public.reporting_periods%rowtype;
  v_today date := coalesce(p_local_date, current_date);
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  if p_start_date is null then
    raise exception 'Укажите дату начала отчётного периода.';
  end if;

  if p_start_date > v_today then
    raise exception 'Дата начала отчётного периода не может быть в будущем.';
  end if;

  select *
  into v_active
  from public.reporting_periods rp
  where rp.user_id = v_user_id
    and rp.status = 'active'
  order by rp.start_date desc, rp.created_at desc
  limit 1;

  if v_active.id is null then
    raise exception 'Активный отчётный период не найден.';
  end if;

  if p_start_date = v_active.start_date then
    return v_active;
  end if;

  select *
  into v_previous
  from public.reporting_periods rp
  where rp.user_id = v_user_id
    and rp.start_date < v_active.start_date
  order by rp.start_date desc, rp.created_at desc
  limit 1;

  if p_start_date > v_active.start_date and v_previous.id is null then
    raise exception 'Нельзя сдвинуть начало периода вперёд, пока нет предыдущего отчётного периода.';
  end if;

  if v_previous.id is not null and p_start_date <= v_previous.start_date then
    raise exception 'Дата начала текущего периода должна быть позже даты начала предыдущего периода.';
  end if;

  if v_previous.id is not null then
    update public.reporting_periods
    set
      end_date = p_start_date - 1,
      updated_at = now()
    where id = v_previous.id;
  end if;

  update public.reporting_periods
  set
    start_date = p_start_date,
    title = public.format_reporting_period_title(p_start_date),
    updated_at = now()
  where id = v_active.id
  returning * into v_updated_active;

  with resolved_periods as (
    select
      t.id as transaction_id,
      t.obligation_id,
      t.amount,
      (
        select rp.id
        from public.reporting_periods rp
        where rp.user_id = v_user_id
          and t.transaction_date >= rp.start_date
          and (rp.end_date is null or t.transaction_date <= rp.end_date)
        order by rp.start_date desc, rp.created_at desc
        limit 1
      ) as resolved_period_id
    from public.transactions t
    where t.user_id = v_user_id
      and t.type = 'expense'
      and t.obligation_id is not null
  ), required_amounts as (
    select
      v_user_id as user_id,
      obligation_id,
      resolved_period_id as period_id,
      sum(amount) as required_amount
    from resolved_periods
    where resolved_period_id is not null
    group by obligation_id, resolved_period_id
  )
  insert into public.obligation_period_amounts (
    user_id,
    obligation_id,
    period_id,
    amount
  )
  select
    user_id,
    obligation_id,
    period_id,
    required_amount
  from required_amounts
  on conflict (obligation_id, period_id) do update
  set
    amount = greatest(public.obligation_period_amounts.amount, excluded.amount),
    updated_at = now();

  update public.transactions t
  set
    period_id = (
      select rp.id
      from public.reporting_periods rp
      where rp.user_id = t.user_id
        and t.transaction_date >= rp.start_date
        and (rp.end_date is null or t.transaction_date <= rp.end_date)
      order by rp.start_date desc, rp.created_at desc
      limit 1
    ),
    updated_at = now()
  where t.user_id = v_user_id
    and t.period_id is distinct from (
      select rp.id
      from public.reporting_periods rp
      where rp.user_id = t.user_id
        and t.transaction_date >= rp.start_date
        and (rp.end_date is null or t.transaction_date <= rp.end_date)
      order by rp.start_date desc, rp.created_at desc
      limit 1
    );

  return v_updated_active;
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
  v_local_date date;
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

  v_local_date := public.get_user_local_date(v_timezone);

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
  from public.get_active_period_dashboard(v_local_date) d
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
    v_local_date,
    v_dashboard.period_start_date
  );
  v_days_in_period := greatest(1, (v_local_date - v_dashboard.period_start_date) + 1);
  v_next_salary := public.get_next_salary_date(
    v_salary_day,
    v_local_date,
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
