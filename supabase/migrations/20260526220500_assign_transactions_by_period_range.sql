create or replace function public.assign_active_period_to_transaction()
returns trigger
language plpgsql
set search_path to 'public'
as $function$
declare
  v_matching_period_id uuid;
begin
  if new.user_id is null then
    raise exception 'user_id is required';
  end if;

  if new.period_id is null then
    select rp.id
    into v_matching_period_id
    from public.reporting_periods rp
    where rp.user_id = new.user_id
      and new.transaction_date >= rp.start_date
      and (rp.end_date is null or new.transaction_date <= rp.end_date)
    order by rp.start_date desc, rp.created_at desc
    limit 1;

    if v_matching_period_id is not null then
      new.period_id := v_matching_period_id;
    end if;
  end if;

  return new;
end;
$function$;
