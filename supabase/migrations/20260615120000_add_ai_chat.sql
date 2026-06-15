-- AI chat: conversations, messages, summaries, usage tracking, financial snapshot RPC.

create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ai_conversations_user_created_at_idx
  on public.ai_conversations (user_id, created_at desc);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role text not null,
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint ai_messages_role_check check (role in ('user', 'assistant', 'system'))
);

create index if not exists ai_messages_conversation_created_at_idx
  on public.ai_messages (conversation_id, created_at desc);

create index if not exists ai_messages_user_created_at_idx
  on public.ai_messages (user_id, created_at desc);

create table if not exists public.ai_conversation_summaries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  summary text not null,
  summarized_until_message_id uuid references public.ai_messages(id) on delete set null,
  summarized_until_created_at timestamptz,
  messages_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ai_conversation_summaries_conversation_key unique (conversation_id)
);

create index if not exists ai_conversation_summaries_user_idx
  on public.ai_conversation_summaries (user_id);

create table if not exists public.ai_usage_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid references public.ai_conversations(id) on delete set null,
  feature text not null,
  provider text not null,
  model text not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  estimated_cost_usd numeric not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists ai_usage_events_user_created_at_idx
  on public.ai_usage_events (user_id, created_at desc);

create index if not exists ai_usage_events_feature_idx
  on public.ai_usage_events (feature);

alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.ai_conversation_summaries enable row level security;
alter table public.ai_usage_events enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ai_conversations'
      and policyname = 'ai_conversations_select_own'
  ) then
    create policy ai_conversations_select_own
      on public.ai_conversations for select to authenticated
      using ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ai_conversations'
      and policyname = 'ai_conversations_insert_own'
  ) then
    create policy ai_conversations_insert_own
      on public.ai_conversations for insert to authenticated
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ai_conversations'
      and policyname = 'ai_conversations_update_own'
  ) then
    create policy ai_conversations_update_own
      on public.ai_conversations for update to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ai_conversations'
      and policyname = 'ai_conversations_delete_own'
  ) then
    create policy ai_conversations_delete_own
      on public.ai_conversations for delete to authenticated
      using ((select auth.uid()) = user_id);
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ai_messages'
      and policyname = 'ai_messages_select_own'
  ) then
    create policy ai_messages_select_own
      on public.ai_messages for select to authenticated
      using ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ai_messages'
      and policyname = 'ai_messages_insert_own'
  ) then
    create policy ai_messages_insert_own
      on public.ai_messages for insert to authenticated
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ai_messages'
      and policyname = 'ai_messages_delete_own'
  ) then
    create policy ai_messages_delete_own
      on public.ai_messages for delete to authenticated
      using ((select auth.uid()) = user_id);
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ai_conversation_summaries'
      and policyname = 'ai_conversation_summaries_select_own'
  ) then
    create policy ai_conversation_summaries_select_own
      on public.ai_conversation_summaries for select to authenticated
      using ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ai_conversation_summaries'
      and policyname = 'ai_conversation_summaries_insert_own'
  ) then
    create policy ai_conversation_summaries_insert_own
      on public.ai_conversation_summaries for insert to authenticated
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ai_conversation_summaries'
      and policyname = 'ai_conversation_summaries_update_own'
  ) then
    create policy ai_conversation_summaries_update_own
      on public.ai_conversation_summaries for update to authenticated
      using ((select auth.uid()) = user_id)
      with check ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ai_conversation_summaries'
      and policyname = 'ai_conversation_summaries_delete_own'
  ) then
    create policy ai_conversation_summaries_delete_own
      on public.ai_conversation_summaries for delete to authenticated
      using ((select auth.uid()) = user_id);
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ai_usage_events'
      and policyname = 'ai_usage_events_select_own'
  ) then
    create policy ai_usage_events_select_own
      on public.ai_usage_events for select to authenticated
      using ((select auth.uid()) = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'ai_usage_events'
      and policyname = 'ai_usage_events_insert_own'
  ) then
    create policy ai_usage_events_insert_own
      on public.ai_usage_events for insert to authenticated
      with check ((select auth.uid()) = user_id);
  end if;
end $$;

drop trigger if exists set_ai_conversations_updated_at on public.ai_conversations;
create trigger set_ai_conversations_updated_at
before update on public.ai_conversations
for each row
execute function set_updated_at();

drop trigger if exists set_ai_conversation_summaries_updated_at on public.ai_conversation_summaries;
create trigger set_ai_conversation_summaries_updated_at
before update on public.ai_conversation_summaries
for each row
execute function set_updated_at();

create or replace function public.get_ai_financial_snapshot()
returns jsonb
language plpgsql
stable
security invoker
set search_path to 'public'
as $function$
declare
  v_user_id uuid := auth.uid();
  v_dashboard jsonb;
  v_obligations jsonb;
  v_comparison jsonb;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select to_jsonb(d)
  into v_dashboard
  from public.get_active_period_dashboard() d
  limit 1;

  select coalesce(jsonb_agg(to_jsonb(o)), '[]'::jsonb)
  into v_obligations
  from public.get_active_period_obligation_status() o;

  select coalesce(jsonb_agg(to_jsonb(c)), '[]'::jsonb)
  into v_comparison
  from public.get_periods_comparison(6) c;

  return jsonb_build_object(
    'dashboard', coalesce(v_dashboard, '{}'::jsonb),
    'obligations', coalesce(v_obligations, '[]'::jsonb),
    'periods_comparison', coalesce(v_comparison, '[]'::jsonb)
  );
end;
$function$;
