-- Period reserve (money set aside until next month) and savings goals (накопить на).
-- Both reduce free_money but do not affect current_balance.

create table if not exists public.period_reserves (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  period_id uuid not null references public.reporting_periods(id) on delete cascade,
  amount numeric not null default 0,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  constraint period_reserves_amount_check check (amount >= 0),
  constraint period_reserves_user_period_key unique (user_id, period_id)
);

create index if not exists period_reserves_user_id_idx on public.period_reserves(user_id);
create index if not exists period_reserves_period_id_idx on public.period_reserves(period_id);

alter table public.period_reserves enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'period_reserves'
      and policyname = 'Users can view their own period reserves'
  ) then
    create policy "Users can view their own period reserves"
      on public.period_reserves for select to authenticated
      using ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'period_reserves'
      and policyname = 'Users can insert their own period reserves'
  ) then
    create policy "Users can insert their own period reserves"
      on public.period_reserves for insert to authenticated
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'period_reserves'
      and policyname = 'Users can update their own period reserves'
  ) then
    create policy "Users can update their own period reserves"
      on public.period_reserves for update to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'period_reserves'
      and policyname = 'Users can delete their own period reserves'
  ) then
    create policy "Users can delete their own period reserves"
      on public.period_reserves for delete to authenticated
      using ((select auth.uid()) = user_id);
  end if;
end $$;

drop trigger if exists set_period_reserves_updated_at on public.period_reserves;
create trigger set_period_reserves_updated_at
before update on public.period_reserves
for each row
execute function set_updated_at();

create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  target_amount numeric not null,
  saved_amount numeric not null default 0,
  is_active boolean not null default true,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  constraint savings_goals_name_check check (char_length(trim(name)) > 0),
  constraint savings_goals_target_amount_check check (target_amount > 0),
  constraint savings_goals_saved_amount_check check (saved_amount >= 0)
);

create index if not exists savings_goals_user_id_idx on public.savings_goals(user_id);

alter table public.savings_goals enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'savings_goals'
      and policyname = 'Users can view their own savings goals'
  ) then
    create policy "Users can view their own savings goals"
      on public.savings_goals for select to authenticated
      using ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'savings_goals'
      and policyname = 'Users can insert their own savings goals'
  ) then
    create policy "Users can insert their own savings goals"
      on public.savings_goals for insert to authenticated
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'savings_goals'
      and policyname = 'Users can update their own savings goals'
  ) then
    create policy "Users can update their own savings goals"
      on public.savings_goals for update to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'savings_goals'
      and policyname = 'Users can delete their own savings goals'
  ) then
    create policy "Users can delete their own savings goals"
      on public.savings_goals for delete to authenticated
      using ((select auth.uid()) = user_id);
  end if;
end $$;

drop trigger if exists set_savings_goals_updated_at on public.savings_goals;
create trigger set_savings_goals_updated_at
before update on public.savings_goals
for each row
execute function set_updated_at();

-- Update active period dashboard: subtract reserve + savings goals from free_money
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
  ), allocations as (
    select
      coalesce((
        select pr.amount
        from public.period_reserves pr
        where pr.user_id = v_user_id
          and pr.period_id = v_period.id
      ), 0) as period_reserve_total,
      coalesce((
        select sum(sg.saved_amount)
        from public.savings_goals sg
        where sg.user_id = v_user_id
          and sg.is_active = true
      ), 0) as savings_goals_total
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
    greatest(
      opening.opening_balance + tx.period_balance
        - planned.obligations_remaining_total
        - allocations.period_reserve_total
        - allocations.savings_goals_total,
      0
    )
  from opening, tx, planned, allocations;
end;
$function$;

-- Update per-period dashboard for analytics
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
  ), allocations as (
    select
      coalesce((
        select pr.amount
        from public.period_reserves pr
        where pr.user_id = v_user_id
          and pr.period_id = v_period.id
      ), 0) as period_reserve_total,
      coalesce((
        select sum(sg.saved_amount)
        from public.savings_goals sg
        where sg.user_id = v_user_id
          and sg.is_active = true
          and v_period.status = 'active'
      ), 0) as savings_goals_total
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
    greatest(
      opening.opening_balance + tx.period_balance
        - planned.obligations_remaining_total
        - allocations.period_reserve_total
        - allocations.savings_goals_total,
      0
    )
  from opening, tx, planned, allocations;
end;
$function$;
