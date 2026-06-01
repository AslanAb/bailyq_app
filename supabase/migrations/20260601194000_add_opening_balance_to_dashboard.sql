drop function if exists public.get_active_period_dashboard();

create function public.get_active_period_dashboard()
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
  free_money numeric
)
language plpgsql
stable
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
      coalesce(sum(case when t.type = 'expense' and t.category_id is not null and t.transaction_date = current_date then t.amount else 0 end), 0) as today_ordinary_expenses_total,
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
