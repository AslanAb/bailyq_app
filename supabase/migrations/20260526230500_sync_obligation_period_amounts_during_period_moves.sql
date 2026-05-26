create or replace function public.start_reporting_period(p_start_date date)
returns public.reporting_periods
language plpgsql
set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_active public.reporting_periods%rowtype;
  v_new_period public.reporting_periods%rowtype;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  if p_start_date is null then
    raise exception 'Укажите дату начала отчётного периода.';
  end if;

  if p_start_date > current_date then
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

create or replace function public.update_active_reporting_period_start_date(p_start_date date)
returns public.reporting_periods
language plpgsql
set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_active public.reporting_periods%rowtype;
  v_previous public.reporting_periods%rowtype;
  v_updated_active public.reporting_periods%rowtype;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  if p_start_date is null then
    raise exception 'Укажите дату начала отчётного периода.';
  end if;

  if p_start_date > current_date then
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
