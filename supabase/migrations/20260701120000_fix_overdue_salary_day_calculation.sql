-- When the planned salary date arrives but the user has not updated it yet,
-- keep 0 days until salary instead of jumping to the next month.

create or replace function public.get_next_salary_date(
  p_salary_day int,
  p_from date default current_date,
  p_period_start date default null
)
returns date
language plpgsql
stable
set search_path to 'public'
as $function$
declare
  v_candidate date;
  v_year int;
  v_month int;
begin
  p_from := coalesce(p_from, current_date);

  if p_period_start is not null then
    if p_period_start <= public.get_salary_date_in_month(
      extract(year from p_period_start)::int,
      extract(month from p_period_start)::int,
      p_salary_day
    ) then
      v_year := extract(year from p_period_start)::int;
      v_month := extract(month from p_period_start)::int;

      if v_month = 12 then
        v_year := v_year + 1;
        v_month := 1;
      else
        v_month := v_month + 1;
      end if;

      v_candidate := public.get_salary_date_in_month(v_year, v_month, p_salary_day);
    else
      v_candidate := public.get_first_salary_date_after(p_period_start, p_salary_day);
    end if;
  else
    v_candidate := public.get_first_salary_date_after(p_from, p_salary_day);
  end if;

  return v_candidate;
end;
$function$;

create or replace function public.get_days_until_next_salary(
  p_salary_day int,
  p_from date default current_date,
  p_period_start date default null
)
returns int
language sql
stable
set search_path to 'public'
as $$
  select greatest(
    0,
    (public.get_next_salary_date(p_salary_day, p_from, p_period_start) - p_from)::int
  );
$$;

create or replace function public.get_spendable_limits_json(
  p_free_money numeric,
  p_today_ordinary_expenses numeric,
  p_days_until_next_salary int
)
returns jsonb
language plpgsql
immutable
set search_path to 'public'
as $function$
declare
  v_effective_days int;
  v_start_of_day_free numeric;
  v_base_today numeric;
  v_today_spendable numeric;
  v_free_for_next numeric;
  v_next_days numeric;
begin
  v_effective_days := case when p_days_until_next_salary <= 0 then 1 else p_days_until_next_salary end;

  v_start_of_day_free := p_free_money + p_today_ordinary_expenses;
  v_base_today := greatest(0, floor(v_start_of_day_free / v_effective_days));
  v_today_spendable := greatest(
    0,
    least(p_free_money, v_base_today - p_today_ordinary_expenses)
  );

  if v_effective_days = 1 then
    return jsonb_build_object(
      'start_of_day_free_money', v_start_of_day_free,
      'today_budget_at_day_start', v_base_today,
      'today_spendable', v_today_spendable,
      'next_days_spendable', 0,
      'today_ordinary_expenses_total', coalesce(p_today_ordinary_expenses, 0)
    );
  end if;

  v_free_for_next := greatest(0, p_free_money - v_today_spendable);
  v_next_days := floor(v_free_for_next / (v_effective_days - 1));

  return jsonb_build_object(
    'start_of_day_free_money', v_start_of_day_free,
    'today_budget_at_day_start', v_base_today,
    'today_spendable', v_today_spendable,
    'next_days_spendable', v_next_days,
    'today_ordinary_expenses_total', coalesce(p_today_ordinary_expenses, 0)
  );
end;
$function$;
