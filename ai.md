# Zhaneko — MVP подключение ИИ-ассистента

## Цель этапа

Нужно внедрить первый рабочий AI-модуль в приложение Zhaneko:

```text
AI Chat + финансовый snapshot + история последних сообщений + summary старой переписки
```

На этом этапе НЕ делаем:

```text
- долгосрочную память пользователя
- intent detection
- поведенческие паттерны
- автоматическое распознавание психологических триггеров
- RAG
- embeddings
- fine-tuning
```

Главная политика:

```text
Бэкенд считает цифры.
ИИ объясняет цифры.
ИИ не придумывает финансовые данные.
```

---

# 1. Текущая база

В Supabase уже есть основные таблицы:

```text
profiles
categories
financial_settings
reporting_periods
transactions
obligation_types
obligations
obligation_period_amounts
piggy_bank_movements
savings_goals
savings_goal_movements
```

Уже есть важные RPC-функции:

```text
get_active_period_dashboard()
get_active_period_obligation_status()
get_periods_comparison(p_limit)
```

Их нужно использовать как основу для AI snapshot.

---

# 2. Что должно получиться в MVP

Пользователь открывает AI Chat и пишет, например:

```text
Сколько я могу потратить сегодня?
```

Приложение делает:

```text
Expo App
 ↓
Supabase Edge Function: ai-chat
 ↓
Supabase RPC / DB
 ↓
financial_snapshot
 ↓
последние 10–20 сообщений чата
 ↓
summary старой истории, если есть
 ↓
DeepSeek API
 ↓
ответ на русском
 ↓
сохранение assistant message
 ↓
показ ответа в приложении
```

---

# 3. Новые таблицы

Нужно создать таблицы:

```text
ai_conversations
ai_messages
ai_conversation_summaries
ai_usage_events
```

---

## 3.1 `ai_conversations`

Хранит список AI-чатов пользователя.

```sql
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
```

Индексы:

```sql
create index if not exists ai_conversations_user_created_at_idx
on public.ai_conversations (user_id, created_at desc);
```

---

## 3.2 `ai_messages`

Хранит сообщения чата.

```sql
create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
```

Индексы:

```sql
create index if not exists ai_messages_conversation_created_at_idx
on public.ai_messages (conversation_id, created_at desc);

create index if not exists ai_messages_user_created_at_idx
on public.ai_messages (user_id, created_at desc);
```

---

## 3.3 `ai_conversation_summaries`

Хранит summary старой части чата.

```sql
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
  unique(conversation_id)
);
```

Индексы:

```sql
create index if not exists ai_conversation_summaries_user_idx
on public.ai_conversation_summaries (user_id);
```

---

## 3.4 `ai_usage_events`

Хранит usage по AI-запросам.

```sql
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
```

Индексы:

```sql
create index if not exists ai_usage_events_user_created_at_idx
on public.ai_usage_events (user_id, created_at desc);

create index if not exists ai_usage_events_feature_idx
on public.ai_usage_events (feature);
```

---

# 4. RLS для новых таблиц

Включить RLS:

```sql
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.ai_conversation_summaries enable row level security;
alter table public.ai_usage_events enable row level security;
```

Политики:

```sql
create policy "ai_conversations_select_own"
on public.ai_conversations
for select
using (auth.uid() = user_id);

create policy "ai_conversations_insert_own"
on public.ai_conversations
for insert
with check (auth.uid() = user_id);

create policy "ai_conversations_update_own"
on public.ai_conversations
for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "ai_conversations_delete_own"
on public.ai_conversations
for delete
using (auth.uid() = user_id);
```

```sql
create policy "ai_messages_select_own"
on public.ai_messages
for select
using (auth.uid() = user_id);

create policy "ai_messages_insert_own"
on public.ai_messages
for insert
with check (auth.uid() = user_id);

create policy "ai_messages_delete_own"
on public.ai_messages
for delete
using (auth.uid() = user_id);
```

```sql
create policy "ai_conversation_summaries_select_own"
on public.ai_conversation_summaries
for select
using (auth.uid() = user_id);

create policy "ai_conversation_summaries_insert_own"
on public.ai_conversation_summaries
for insert
with check (auth.uid() = user_id);

create policy "ai_conversation_summaries_update_own"
on public.ai_conversation_summaries
for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "ai_conversation_summaries_delete_own"
on public.ai_conversation_summaries
for delete
using (auth.uid() = user_id);
```

```sql
create policy "ai_usage_events_select_own"
on public.ai_usage_events
for select
using (auth.uid() = user_id);

create policy "ai_usage_events_insert_own"
on public.ai_usage_events
for insert
with check (auth.uid() = user_id);
```

---

# 5. RPC `get_ai_financial_snapshot`

Создать новую RPC-функцию, которая возвращает JSON для ИИ.

На MVP можно собрать snapshot на основе уже существующих RPC:

```text
get_active_period_dashboard()
get_active_period_obligation_status()
get_periods_comparison(6)
```

Функция должна вернуть один JSONB.

Пример результата:

```json
{
  "period": {
    "id": "...",
    "title": "Июнь 2026",
    "start_date": "2026-06-01"
  },
  "money": {
    "current_balance": 82000,
    "free_money": 47000,
    "safety_buffer": 10000,
    "safe_to_spend": 37000
  },
  "expenses": {
    "ordinary_expenses_total": 180000,
    "today_ordinary_expenses_total": 7000
  },
  "obligations": {
    "planned_total": 250000,
    "paid_total": 180000,
    "remaining_total": 70000,
    "items": []
  },
  "history": {
    "periods_comparison": []
  }
}
```

Важно:

```text
ИИ получает только готовые цифры.
ИИ не должен сам считать balance/free_money/obligations_remaining.
```

---

## 5.1 Минимальная версия функции

Для MVP достаточно:

```sql
create or replace function public.get_ai_financial_snapshot()
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  v_dashboard jsonb;
  v_obligations jsonb;
  v_comparison jsonb;
begin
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
$$;
```

Позже эту функцию можно расширить:

```text
- daily_limit
- days_until_salary
- risk_level
- avg_daily_expense_7d
- top_categories
- forecast
```

---

# 6. Supabase Edge Function `ai-chat`

Создать Edge Function:

```text
supabase/functions/ai-chat/index.ts
```

Назначение:

```text
- принять сообщение пользователя
- проверить JWT
- создать conversation, если conversation_id не передан
- сохранить user message
- получить financial_snapshot
- получить summary
- получить последние 10–20 сообщений
- отправить prompt в DeepSeek
- сохранить assistant message
- записать usage
- при необходимости запустить summary старых сообщений
```

---

## 6.1 Environment variables

Нужны env/secrets:

```env
DEEPSEEK_API_KEY=...
AI_PROVIDER=deepseek
AI_MODEL=deepseek-chat
AI_MAX_INPUT_MESSAGES=20
AI_SUMMARY_THRESHOLD=50
AI_SUMMARY_KEEP_LAST=20
```

OpenAI/DeepSeek ключи нельзя хранить в Expo-приложении.

---

## 6.2 Request body

```ts
type AiChatRequest = {
  message: string;
  conversation_id?: string;
};
```

---

## 6.3 Response body

```ts
type AiChatResponse = {
  conversation_id: string;
  message: {
    role: "assistant";
    content: string;
    created_at: string;
  };
};
```

---

# 7. Логика `ai-chat`

## Шаг 1. Проверить пользователя

Edge Function должна работать только с JWT.

```text
verify_jwt = true
```

Получить текущего пользователя через Supabase Auth.

Если пользователя нет:

```text
return 401
```

---

## Шаг 2. Проверить лимит

На MVP можно сделать простой лимит:

```text
10 AI-сообщений в день на пользователя
```

Проверка:

```sql
select count(*)
from public.ai_usage_events
where user_id = auth.uid()
  and feature = 'ai_chat'
  and created_at >= date_trunc('day', now());
```

Если лимит превышен:

```json
{
  "error": "daily_ai_limit_reached",
  "message": "Дневной лимит AI-сообщений исчерпан."
}
```

---

## Шаг 3. Создать conversation, если нужно

Если `conversation_id` не передан:

```text
создать ai_conversations
title = первые 40–60 символов сообщения
```

Если `conversation_id` передан:

```text
проверить, что conversation.user_id = current user
```

---

## Шаг 4. Сохранить user message

```text
insert into ai_messages:
role = user
content = request.message
metadata = {}
```

---

## Шаг 5. Получить financial snapshot

Вызвать:

```ts
supabase.rpc("get_ai_financial_snapshot");
```

---

## Шаг 6. Получить summary старой истории

```text
select summary
from ai_conversation_summaries
where conversation_id = ...
```

Если summary нет — просто не передавать.

---

## Шаг 7. Получить последние 10–20 сообщений

```text
select role, content, created_at
from ai_messages
where conversation_id = ...
order by created_at desc
limit 20
```

Потом развернуть в нормальный порядок:

```text
oldest → newest
```

---

# 8. System prompt

Использовать такой system prompt:

```text
Ты финансовый ассистент приложения Zhaneko.

Твоя задача:
- помогать пользователю понимать его финансы
- отвечать на русском языке
- объяснять коротко, понятно и по делу
- опираться только на переданный financial_snapshot
- не выдумывать цифры
- не делать точные расчеты, если их нет в snapshot
- если данных недостаточно, честно сказать, каких данных не хватает
- не стыдить пользователя
- не давать банковских, юридических или инвестиционных гарантий
- не советовать брать кредиты или рассрочки как безопасное решение
- если риск высокий, говорить прямо, но спокойно

Главный принцип:
Бэкенд считает цифры. Ты объясняешь человеку, что эти цифры значат.

Формат ответа:
- сначала короткий вывод
- затем 2–4 причины с цифрами
- затем практический совет
```

---

# 9. Prompt payload для DeepSeek

Edge Function должна отправить модели:

```json
{
  "system": "...",
  "financial_snapshot": {},
  "conversation_summary": "...",
  "recent_messages": [],
  "user_message": "..."
}
```

Но фактически в chat completions это будет как messages:

```ts
const messages = [
  {
    role: "system",
    content: SYSTEM_PROMPT,
  },
  {
    role: "system",
    content: `Financial snapshot JSON:\n${JSON.stringify(snapshot)}`,
  },
  {
    role: "system",
    content: summary
      ? `Conversation summary:\n${summary}`
      : "No conversation summary yet.",
  },
  ...recentMessages,
  {
    role: "user",
    content: request.message,
  },
];
```

Важно:

```text
Не отправлять все сообщения чата.
Не отправлять все транзакции.
Не отправлять лишние персональные данные.
```

---

# 10. Вызов DeepSeek

Сделать отдельный helper:

```text
supabase/functions/_shared/ai/deepseek.ts
```

Пример:

```ts
export async function callDeepSeekChat(params: {
  apiKey: string;
  model: string;
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
}) {
  const response = await fetch("https://api.deepseek.com/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: params.model,
      messages: params.messages,
      temperature: 0.3,
      max_tokens: 800,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`DeepSeek API error: ${response.status} ${errorText}`);
  }

  return await response.json();
}
```

---

# 11. Сохранить assistant message

После ответа DeepSeek:

```text
insert into ai_messages:
role = assistant
content = aiText
metadata = {
  provider,
  model,
  usage
}
```

---

# 12. Сохранить usage

Если DeepSeek вернул usage:

```json
{
  "prompt_tokens": 2000,
  "completion_tokens": 400,
  "total_tokens": 2400
}
```

Сохранить:

```text
ai_usage_events:
feature = ai_chat
provider = deepseek
model = AI_MODEL
input_tokens = prompt_tokens
output_tokens = completion_tokens
```

Стоимость пока можно писать `0`, если нет точной формулы.

Позже добавить расчет стоимости.

---

# 13. Summary logic

## 13.1 Когда делать summary

После сохранения assistant message проверить:

```text
сколько сообщений в conversation еще не покрыто summary
```

На MVP можно проще:

```text
если всего сообщений в conversation > 50
```

Но лучше:

```text
если сообщений после summarized_until_created_at > 50
```

---

## 13.2 Как делать summary

Если сообщений больше порога:

```text
1. взять старые сообщения
2. оставить последние 20 как живой контекст
3. старые отправить в DeepSeek на summary
4. сохранить/обновить ai_conversation_summaries
```

Пример:

```text
conversation содержит 70 сообщений
AI_SUMMARY_KEEP_LAST = 20

Берем первые 50 сообщений
Отправляем на summary
Последние 20 не сжимаем
```

---

## 13.3 Summary prompt

```text
Сделай краткое summary финансового диалога для будущего AI-ассистента.

Важно сохранить:
- цели пользователя
- финансовые правила, которые обсуждали
- важные решения
- контекст прошлых вопросов
- предупреждения ассистента
- повторяющиеся темы

Не сохраняй:
- лишнюю болтовню
- повторы
- неважные детали

Пиши на русском.
Максимум 1500 символов.
```

---

## 13.4 Как обновлять summary

Если summary уже есть, новая summary должна учитывать старую:

```text
Old summary:
...

New messages:
...

Сделай обновленное summary.
```

То есть не перетирать смысл, а обновлять.

---

# 14. Expo integration

Создать API-функцию:

```ts
export async function sendAiMessage(params: {
  message: string;
  conversationId?: string;
}) {
  const { data, error } = await supabase.functions.invoke("ai-chat", {
    body: {
      message: params.message,
      conversation_id: params.conversationId,
    },
  });

  if (error) throw error;

  return data;
}
```

---

# 15. React Query mutation

```ts
const sendAiMessageMutation = useMutation({
  mutationFn: sendAiMessage,
  onSuccess: () => {
    queryClient.invalidateQueries({
      queryKey: ["ai-messages", conversationId],
    });
    queryClient.invalidateQueries({ queryKey: ["ai-conversations"] });
  },
});
```

---

# 16. UI для AI Chat Screen

Минимальный экран:

```text
- Header: AI Финансовый помощник
- список сообщений
- input
- кнопка отправки
- loading indicator
- error state
```

Быстрые вопросы:

```text
Сколько я могу потратить сегодня?
Почему свободных денег мало?
Какие обязательства еще не закрыты?
На что обратить внимание сегодня?
Могу ли я сделать покупку?
```

---

# 17. Получение сообщений

Сделать query:

```ts
export async function getAiMessages(conversationId: string) {
  const { data, error } = await supabase
    .from("ai_messages")
    .select("id, role, content, metadata, created_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .limit(100);

  if (error) throw error;

  return data;
}
```

На MVP можно `limit 100`.

Позже сделать пагинацию.

---

# 18. Получение conversations

```ts
export async function getAiConversations() {
  const { data, error } = await supabase
    .from("ai_conversations")
    .select("id, title, created_at, updated_at")
    .order("updated_at", { ascending: false });

  if (error) throw error;

  return data;
}
```

---

# 19. Обновление `updated_at`

Когда добавляется новое сообщение, нужно обновлять `ai_conversations.updated_at`.

Можно делать в Edge Function вручную:

```ts
await supabase
  .from("ai_conversations")
  .update({ updated_at: new Date().toISOString() })
  .eq("id", conversationId)
  .eq("user_id", userId);
```

---

# 20. Ошибки

Edge Function должна возвращать понятные ошибки:

```text
401 — пользователь не авторизован
400 — пустое сообщение
403 — conversation не принадлежит пользователю
429 — лимит AI-запросов исчерпан
500 — ошибка AI provider
```

Формат:

```json
{
  "error": "daily_ai_limit_reached",
  "message": "Дневной лимит AI-сообщений исчерпан."
}
```

---

# 21. Тестовые сценарии

Проверить:

```text
1. Пользователь пишет первое сообщение без conversation_id
   → создается conversation
   → сохраняется user message
   → сохраняется assistant message

2. Пользователь продолжает чат с conversation_id
   → новый message попадает в тот же чат

3. AI получает financial_snapshot
   → ответ содержит реальные цифры из snapshot

4. У пользователя нет активного периода
   → ассистент честно говорит, что данных недостаточно

5. Пользователь спрашивает:
   “Сколько я могу потратить сегодня?”
   → ответ опирается на dashboard/free_money

6. Пользователь спрашивает:
   “Какие обязательства еще не закрыты?”
   → ответ использует obligation_status

7. В чате больше 50 сообщений
   → создается или обновляется ai_conversation_summaries

8. После создания summary
   → в следующие AI-запросы отправляется summary + последние 20 сообщений

9. Превышен дневной лимит
   → Edge Function возвращает 429

10. DeepSeek API недоступен
   → пользователь видит нормальную ошибку, а приложение не падает
```

---

# 22. Acceptance Criteria

MVP считается готовым, если:

```text
- есть таблицы ai_conversations, ai_messages, ai_conversation_summaries, ai_usage_events
- включен RLS
- есть RPC get_ai_financial_snapshot()
- есть Edge Function ai-chat
- сообщение пользователя сохраняется
- ответ DeepSeek сохраняется
- чат работает из Expo
- ассистент отвечает на русском
- ассистент использует financial_snapshot
- ассистент не выдумывает цифры
- последние 10–20 сообщений передаются в prompt
- после 50+ сообщений создается summary
- старые сообщения не отправляются каждый раз в DeepSeek
- есть базовый дневной лимит AI-запросов
```

---

# 23. Следующие этапы после MVP

После того как чат заработает и будет протестирован:

```text
1. Добавить daily insight
2. Добавить prediction card
3. Добавить ai_user_memories
4. Добавить команду “запомни”
5. Добавить intent detection
6. Добавить purchase scenario
7. Добавить installment scenario
8. Добавить behavior patterns
9. Добавить AI-настройки тона
10. Добавить feedback like/dislike
```

---

# 24. Главная архитектурная формула

```text
Supabase DB хранит факты.
RPC считает финансовые показатели.
Edge Function собирает контекст и защищает ключи.
DeepSeek объясняет snapshot на русском.
Expo показывает пользователю понятный финансовый ответ.
```

На первом этапе не усложнять. Сначала добиться стабильного AI-чата, который отвечает на основе реальных данных приложения.
