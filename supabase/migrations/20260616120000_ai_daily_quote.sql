-- Daily AI quote for home screen: one row per user per local calendar day.

create table if not exists public.ai_daily_quotes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  local_date date not null,
  quote_text text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ai_daily_quotes_user_local_date_key unique (user_id, local_date)
);

create index if not exists ai_daily_quotes_user_local_date_idx
  on public.ai_daily_quotes (user_id, local_date desc);

alter table public.ai_daily_quotes enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ai_daily_quotes'
      and policyname = 'ai_daily_quotes_select_own'
  ) then
    create policy ai_daily_quotes_select_own
      on public.ai_daily_quotes for select to authenticated
      using (user_id = auth.uid());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ai_daily_quotes'
      and policyname = 'ai_daily_quotes_insert_own'
  ) then
    create policy ai_daily_quotes_insert_own
      on public.ai_daily_quotes for insert to authenticated
      with check (user_id = auth.uid());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ai_daily_quotes'
      and policyname = 'ai_daily_quotes_update_own'
  ) then
    create policy ai_daily_quotes_update_own
      on public.ai_daily_quotes for update to authenticated
      using (user_id = auth.uid())
      with check (user_id = auth.uid());
  end if;
end $$;
