create or replace function public.delete_active_reporting_period()
returns public.reporting_periods
language plpgsql
security invoker
set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_active public.reporting_periods%rowtype;
  v_previous public.reporting_periods%rowtype;
  v_reactivated public.reporting_periods%rowtype;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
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

  select *
  into v_previous
  from public.reporting_periods rp
  where rp.user_id = v_user_id
    and rp.start_date < v_active.start_date
  order by rp.start_date desc, rp.created_at desc
  limit 1;

  update public.reporting_periods rp
  set
    status = 'closed',
    end_date = coalesce(rp.end_date, greatest(rp.start_date, current_date)),
    updated_at = now()
  where rp.id = v_active.id
    and rp.user_id = v_user_id;

  if v_previous.id is not null then
    update public.reporting_periods rp
    set
      status = 'active',
      end_date = null,
      updated_at = now()
    where rp.id = v_previous.id
      and rp.user_id = v_user_id
    returning * into v_reactivated;
  end if;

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
    and (
      t.period_id = v_active.id
      or t.period_id is distinct from (
        select rp.id
        from public.reporting_periods rp
        where rp.user_id = t.user_id
          and t.transaction_date >= rp.start_date
          and (rp.end_date is null or t.transaction_date <= rp.end_date)
        order by rp.start_date desc, rp.created_at desc
        limit 1
      )
    );

  delete from public.obligation_period_amounts opa
  where opa.user_id = v_user_id
    and opa.period_id = v_active.id;

  delete from public.reporting_periods rp
  where rp.id = v_active.id
    and rp.user_id = v_user_id;

  with resolved_periods as (
    select
      t.obligation_id,
      (
        select rp.id
        from public.reporting_periods rp
        where rp.user_id = v_user_id
          and t.transaction_date >= rp.start_date
          and (rp.end_date is null or t.transaction_date <= rp.end_date)
        order by rp.start_date desc, rp.created_at desc
        limit 1
      ) as resolved_period_id,
      sum(t.amount) as required_amount
    from public.transactions t
    where t.user_id = v_user_id
      and t.type = 'expense'
      and t.obligation_id is not null
    group by t.obligation_id, resolved_period_id
  )
  insert into public.obligation_period_amounts (
    user_id,
    obligation_id,
    period_id,
    amount
  )
  select
    v_user_id,
    obligation_id,
    resolved_period_id,
    required_amount
  from resolved_periods
  where resolved_period_id is not null
  on conflict (obligation_id, period_id) do update
  set
    amount = greatest(public.obligation_period_amounts.amount, excluded.amount),
    updated_at = now();

  return v_reactivated;
end;
$function$;
