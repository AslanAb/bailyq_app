-- Analytics RPCs: period list, per-period dashboard, obligations, comparison

create or replace function public.list_reporting_periods(p_limit int default 24)
returns table(
  id uuid,
  title text,
  start_date date,
  end_date date,
  status text
)
language plpgsql
stable
security invoker
set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  return query
  select
    rp.id,
    rp.title,
    rp.start_date,
    rp.end_date,
    rp.status
  from public.reporting_periods rp
  where rp.user_id = v_user_id
  order by
    case when rp.status = 'active' then 0 else 1 end,
    rp.start_date desc,
    rp.created_at desc
  limit greatest(p_limit, 1);
end;
$function$;

create or replace function public.get_period_dashboard(p_period_id uuid)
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
              and t.transaction_date = current_date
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
    opening.opening_balance + tx.period_balance - planned.obligations_remaining_total
  from opening, tx, planned;
end;
$function$;

create or replace function public.get_period_obligation_status(p_period_id uuid)
returns table(
  obligation_id uuid,
  obligation_name text,
  obligation_type_name text,
  paid_amount numeric,
  planned_amount numeric,
  remaining_amount numeric,
  status text
)
language plpgsql
stable
security invoker
set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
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
    return;
  end if;

  return query
  with obligation_status as (
    select
      o.id as obligation_id,
      o.name as obligation_name,
      ot.name as obligation_type_name,
      coalesce(opa.amount, 0) as planned_amount,
      coalesce(sum(t.amount) filter (where t.type = 'expense'), 0) as paid_amount
    from public.obligations o
    join public.obligation_types ot
      on ot.id = o.obligation_type_id
     and ot.user_id = v_user_id
     and ot.is_active = true
    join public.obligation_period_amounts opa
      on opa.obligation_id = o.id
     and opa.period_id = p_period_id
     and opa.user_id = v_user_id
    left join public.transactions t
      on t.obligation_id = o.id
     and t.period_id = p_period_id
     and t.user_id = v_user_id
    where o.user_id = v_user_id
      and o.is_active = true
    group by o.id, o.name, ot.name, opa.amount
  )
  select
    os.obligation_id,
    os.obligation_name,
    os.obligation_type_name,
    os.paid_amount,
    os.planned_amount,
    greatest(os.planned_amount - os.paid_amount, 0) as remaining_amount,
    case
      when os.planned_amount <= 0 and os.paid_amount <= 0 then 'unpaid'
      when os.paid_amount <= 0 then 'unpaid'
      when os.paid_amount < os.planned_amount then 'partial'
      when os.paid_amount = os.planned_amount then 'paid'
      else 'overpaid'
    end as status
  from obligation_status os
  order by os.obligation_name;
end;
$function$;

create or replace function public.get_periods_comparison(p_limit int default 12)
returns table(
  period_id uuid,
  period_title text,
  period_start_date date,
  period_end_date date,
  period_status text,
  income_total numeric,
  ordinary_expenses_total numeric,
  obligations_paid_total numeric,
  total_expenses numeric,
  net_change numeric,
  savings_rate numeric
)
language plpgsql
stable
security invoker
set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  return query
  with periods as (
    select rp.*
    from public.reporting_periods rp
    where rp.user_id = v_user_id
    order by
      case when rp.status = 'active' then 0 else 1 end,
      rp.start_date desc,
      rp.created_at desc
    limit greatest(p_limit, 1)
  ), tx as (
    select
      t.period_id,
      coalesce(sum(case when t.type = 'income' then t.amount else 0 end), 0) as income_total,
      coalesce(sum(case when t.type = 'expense' and t.category_id is not null then t.amount else 0 end), 0) as ordinary_expenses_total,
      coalesce(sum(case when t.type = 'expense' and t.obligation_id is not null then t.amount else 0 end), 0) as obligations_paid_total
    from public.transactions t
    join periods p on p.id = t.period_id
    where t.user_id = v_user_id
    group by t.period_id
  )
  select
    p.id,
    p.title,
    p.start_date,
    p.end_date,
    p.status,
    coalesce(tx.income_total, 0),
    coalesce(tx.ordinary_expenses_total, 0),
    coalesce(tx.obligations_paid_total, 0),
    coalesce(tx.ordinary_expenses_total, 0) + coalesce(tx.obligations_paid_total, 0),
    coalesce(tx.income_total, 0) - (coalesce(tx.ordinary_expenses_total, 0) + coalesce(tx.obligations_paid_total, 0)),
    case
      when coalesce(tx.income_total, 0) > 0 then
        round(
          ((coalesce(tx.income_total, 0) - (coalesce(tx.ordinary_expenses_total, 0) + coalesce(tx.obligations_paid_total, 0)))
            / coalesce(tx.income_total, 0)) * 100,
          1
        )
      else 0
    end
  from periods p
  left join tx on tx.period_id = p.id
  order by
    case when p.status = 'active' then 0 else 1 end,
    p.start_date desc;
end;
$function$;
