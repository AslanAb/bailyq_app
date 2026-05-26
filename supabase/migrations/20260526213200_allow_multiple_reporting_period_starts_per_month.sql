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

  update public.transactions t
  set
    period_id = v_new_period.id,
    updated_at = now()
  where t.user_id = v_user_id
    and t.transaction_date >= p_start_date
    and t.period_id is distinct from v_new_period.id;

  return v_new_period;
end;
$function$;
