alter table public.profiles
add column if not exists salary_day_of_month smallint;

update public.profiles
set salary_day_of_month = 10
where salary_day_of_month is null;

alter table public.profiles
alter column salary_day_of_month set default 10;

alter table public.profiles
alter column salary_day_of_month set not null;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_salary_day_of_month_check'
  ) then
    alter table public.profiles
    add constraint profiles_salary_day_of_month_check
    check (salary_day_of_month between 1 and 31);
  end if;
end $$;
