drop function if exists public.update_active_reporting_period_start_date(date);

create function public.update_active_reporting_period_start_date(p_start_date date)
returns public.reporting_periods
language plpgsql
set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_active public.reporting_periods%rowtype;
  v_previous public.reporting_periods%rowtype;
  v_updated_active public.reporting_periods%rowtype;
  v_old_start_date date;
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

  if v_previous.id is not null and p_start_date <= v_previous.start_date then
    raise exception 'Дата начала текущего периода должна быть позже даты начала предыдущего периода.';
  end if;

  v_old_start_date := v_active.start_date;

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

  if p_start_date > v_old_start_date then
    if v_previous.id is not null then
      update public.transactions t
      set
        period_id = v_previous.id,
        updated_at = now()
      where t.user_id = v_user_id
        and t.transaction_date >= v_old_start_date
        and t.transaction_date < p_start_date
        and t.period_id is distinct from v_previous.id;
    else
      update public.transactions t
      set
        period_id = null,
        updated_at = now()
      where t.user_id = v_user_id
        and t.transaction_date >= v_old_start_date
        and t.transaction_date < p_start_date
        and t.period_id is not null;
    end if;
  end if;

  update public.transactions t
  set
    period_id = v_updated_active.id,
    updated_at = now()
  where t.user_id = v_user_id
    and t.transaction_date >= p_start_date
    and t.period_id is distinct from v_updated_active.id;

  return v_updated_active;
end;
$function$;
