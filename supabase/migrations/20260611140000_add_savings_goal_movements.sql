create table if not exists public.savings_goal_movements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  goal_id uuid not null references public.savings_goals(id) on delete cascade,
  period_id uuid not null references public.reporting_periods(id) on delete cascade,
  amount numeric not null,
  movement_type text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint savings_goal_movements_amount_check check (amount > 0),
  constraint savings_goal_movements_movement_type_check
    check (movement_type in ('deposit', 'withdrawal'))
);

create index if not exists savings_goal_movements_user_id_idx
  on public.savings_goal_movements(user_id);
create index if not exists savings_goal_movements_period_id_idx
  on public.savings_goal_movements(period_id);
create index if not exists savings_goal_movements_goal_id_idx
  on public.savings_goal_movements(goal_id);
create index if not exists savings_goal_movements_created_at_idx
  on public.savings_goal_movements(created_at desc);

alter table public.savings_goal_movements enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'savings_goal_movements'
      and policyname = 'Users can view their own savings goal movements'
  ) then
    create policy "Users can view their own savings goal movements"
      on public.savings_goal_movements for select to authenticated
      using ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'savings_goal_movements'
      and policyname = 'Users can insert their own savings goal movements'
  ) then
    create policy "Users can insert their own savings goal movements"
      on public.savings_goal_movements for insert to authenticated
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'savings_goal_movements'
      and policyname = 'Users can update their own savings goal movements'
  ) then
    create policy "Users can update their own savings goal movements"
      on public.savings_goal_movements for update to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'savings_goal_movements'
      and policyname = 'Users can delete their own savings goal movements'
  ) then
    create policy "Users can delete their own savings goal movements"
      on public.savings_goal_movements for delete to authenticated
      using ((select auth.uid()) = user_id);
  end if;
end $$;

drop trigger if exists set_savings_goal_movements_updated_at on public.savings_goal_movements;
create trigger set_savings_goal_movements_updated_at
before update on public.savings_goal_movements
for each row
execute function set_updated_at();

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

create function public.get_period_dashboard(p_period_id uuid)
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
      and v_period.status = 'active'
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
        - case when v_period.status = 'active' then greatest(piggy.balance, 0) else 0 end
        - savings.savings_goals_total,
      0
    )
  from opening, tx, planned, piggy, savings_movements, savings;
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
  ), piggy as (
    select
      pbm.period_id,
      coalesce(sum(case when pbm.movement_type = 'deposit' then pbm.amount else 0 end), 0) as deposits_total,
      coalesce(sum(case when pbm.movement_type = 'withdrawal' then pbm.amount else 0 end), 0) as withdrawals_total
    from public.piggy_bank_movements pbm
    join periods p on p.id = pbm.period_id
    where pbm.user_id = v_user_id
    group by pbm.period_id
  ), savings as (
    select
      sgm.period_id,
      coalesce(sum(case when sgm.movement_type = 'deposit' then sgm.amount else 0 end), 0) as deposits_total,
      coalesce(sum(case when sgm.movement_type = 'withdrawal' then sgm.amount else 0 end), 0) as withdrawals_total
    from public.savings_goal_movements sgm
    join periods p on p.id = sgm.period_id
    where sgm.user_id = v_user_id
    group by sgm.period_id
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
    coalesce(tx.ordinary_expenses_total, 0)
      + coalesce(tx.obligations_paid_total, 0)
      + coalesce(piggy.deposits_total, 0)
      - coalesce(piggy.withdrawals_total, 0)
      + coalesce(savings.deposits_total, 0)
      - coalesce(savings.withdrawals_total, 0),
    coalesce(tx.income_total, 0)
      - (
        coalesce(tx.ordinary_expenses_total, 0)
        + coalesce(tx.obligations_paid_total, 0)
        + coalesce(piggy.deposits_total, 0)
        - coalesce(piggy.withdrawals_total, 0)
        + coalesce(savings.deposits_total, 0)
        - coalesce(savings.withdrawals_total, 0)
      ),
    case
      when coalesce(tx.income_total, 0) > 0 then
        round(
          (
            (
              coalesce(tx.income_total, 0)
              - (
                coalesce(tx.ordinary_expenses_total, 0)
                + coalesce(tx.obligations_paid_total, 0)
                + coalesce(piggy.deposits_total, 0)
                - coalesce(piggy.withdrawals_total, 0)
                + coalesce(savings.deposits_total, 0)
                - coalesce(savings.withdrawals_total, 0)
              )
            ) / coalesce(tx.income_total, 0)
          ) * 100,
          1
        )
      else 0
    end
  from periods p
  left join tx on tx.period_id = p.id
  left join piggy on piggy.period_id = p.id
  left join savings on savings.period_id = p.id
  order by
    case when p.status = 'active' then 0 else 1 end,
    p.start_date desc;
end;
$function$;
