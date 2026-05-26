create table if not exists public.financial_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  current_balance numeric not null default 0,
  safety_buffer numeric not null default 0,
  salary_planning_mode text not null default 'conservative',
  salary_day_of_month smallint not null default 10,
  kaspi_red_installments_count smallint not null default 4,
  kaspi_red_payment_day smallint,
  created_at timestamp with time zone not null default now(),
  updated_at timestamp with time zone not null default now(),
  constraint financial_settings_salary_planning_mode_check
    check (salary_planning_mode in ('conservative', 'middle', 'optimistic')),
  constraint financial_settings_salary_day_of_month_check
    check (salary_day_of_month between 1 and 31),
  constraint financial_settings_safety_buffer_check
    check (safety_buffer >= 0),
  constraint financial_settings_kaspi_red_installments_count_check
    check (kaspi_red_installments_count between 1 and 24),
  constraint financial_settings_kaspi_red_payment_day_check
    check (kaspi_red_payment_day is null or kaspi_red_payment_day between 1 and 31)
);

alter table public.financial_settings enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'financial_settings'
      and policyname = 'Users can view their own financial settings'
  ) then
    create policy "Users can view their own financial settings"
      on public.financial_settings
      for select
      to authenticated
      using ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'financial_settings'
      and policyname = 'Users can insert their own financial settings'
  ) then
    create policy "Users can insert their own financial settings"
      on public.financial_settings
      for insert
      to authenticated
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'financial_settings'
      and policyname = 'Users can update their own financial settings'
  ) then
    create policy "Users can update their own financial settings"
      on public.financial_settings
      for update
      to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'financial_settings'
      and policyname = 'Users can delete their own financial settings'
  ) then
    create policy "Users can delete their own financial settings"
      on public.financial_settings
      for delete
      to authenticated
      using ((select auth.uid()) = user_id);
  end if;
end $$;

drop trigger if exists set_financial_settings_updated_at on public.financial_settings;
create trigger set_financial_settings_updated_at
before update on public.financial_settings
for each row
execute function set_updated_at();

insert into public.financial_settings (
  user_id,
  salary_day_of_month
)
select
  p.user_id,
  coalesce(p.salary_day_of_month, 10)
from public.profiles p
on conflict (user_id) do update
set salary_day_of_month = excluded.salary_day_of_month;

alter table public.profiles
drop constraint if exists profiles_salary_day_of_month_check;

alter table public.profiles
drop column if exists salary_day_of_month;
