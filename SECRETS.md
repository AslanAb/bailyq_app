# Секреты и переменные окружения Zhaneko

Документ описывает все секреты и env-переменные, которые используются в проекте: где хранятся, зачем нужны и как их задавать.

> **Важно:** не коммитьте файлы с реальными ключами (`.env`, `supabase/.env.local`). Публичные `EXPO_PUBLIC_*` попадают в клиентский бандл — это нормально для Supabase anon key, но не для API-ключей LLM.

---

## Сводная таблица

| Переменная | Где используется | Секрет? | Обязательна |
| --- | --- | --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | Expo app, Vercel web, тест-скрипты | Нет (публичный URL) | Да (prod) |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Expo app, Vercel web, тест-скрипты | Публичный, но не публиковать произвольно | Да (prod) |
| `DEEPSEEK_API_KEY` | Supabase Edge Functions (`ai-chat`, `ai-daily-quote`, `ai-test`) | **Да** | Да для AI |
| `AI_PROVIDER` | Edge Functions | Нет | Нет (default: `deepseek`) |
| `AI_MODEL` | Edge Functions | Нет | Нет (default: `deepseek-chat`) |
| `AI_MAX_INPUT_MESSAGES` | Edge `ai-chat` | Нет | Нет (default: `10`) |
| `AI_MAX_OUTPUT_TOKENS` | Edge `ai-chat` | Нет | Нет (default: `500`) |
| `AI_SUMMARY_THRESHOLD` | Edge `ai-chat` (summary) | Нет | Нет (default: `80`) |
| `AI_SUMMARY_KEEP_LAST` | Edge `ai-chat` (summary) | Нет | Нет (default: `10`) |
| `AI_DAILY_LIMIT` | Edge `ai-chat` (лимит сообщений/день) | Нет | Нет (default: `10`) |
| `AI_DAILY_QUOTE_LIMIT` | Edge `ai-daily-quote` | Нет | Нет (default: `8`) |
| `AI_DAILY_QUOTE_MAX_TOKENS` | Edge `ai-daily-quote` | Нет | Нет (default: `120`) |
| `SUPABASE_URL` | Edge Functions (auto) | Нет | Auto |
| `SUPABASE_ANON_KEY` | Edge Functions (auto) | Публичный | Auto |
| `DATABASE_URL` / `SUPABASE_DB_URL` | Локальные миграции (`scripts/apply-supabase-migrations.mjs`) | **Да** | Только для apply migrations |
| `SUPABASE_DB_PASSWORD` | Локальные миграции (альтернатива `DATABASE_URL`) | **Да** | Только для apply migrations |
| `SUPABASE_ACCESS_TOKEN` | Тест-скрипты AI (`scripts/test-ai-*.mjs`) | Временный JWT пользователя | Только для ручных тестов |

---

## 1. Клиентское приложение (Expo / Web)

Файл: `.env` в корне репозитория (локально). На Vercel — **Project Settings → Environment Variables**.

### `EXPO_PUBLIC_SUPABASE_URL`

- **Описание:** URL проекта Supabase (REST + Auth + Storage + Edge Functions).
- **Пример:** `https://mcuvozjlvifdhihqwosh.supabase.co`
- **Где читается:** `src/lib/supabase-env.ts` → клиент Supabase.
- **Секрет:** нет, но привязан к конкретному проекту.
- **Prod:** Vercel (Production + Preview), EAS при необходимости в `eas.json` / Expo dashboard.

### `EXPO_PUBLIC_SUPABASE_ANON_KEY`

- **Описание:** публичный (anon) ключ Supabase. Используется клиентом для Auth, запросов к БД (с RLS), Storage, вызова Edge Functions с JWT пользователя.
- **Где читается:** `src/lib/supabase-env.ts`.
- **Секрет:** формально публичный ключ, **не** даёт доступ в обход RLS. **Service role key сюда не класть.**
- **Prod:** Vercel, локальный `.env`.

> В коде есть fallback-значения по умолчанию для dev — в production лучше явно задавать env.

---

## 2. Supabase Edge Functions (секреты проекта)

Задаются в **Supabase Dashboard → Project Settings → Edge Functions → Secrets** или через CLI:

```bash
npx supabase secrets set DEEPSEEK_API_KEY=sk-... --project-ref mcuvozjlvifdhihqwosh
```

Локально для `supabase functions serve`: скопировать `supabase/.env.local.example` → `supabase/.env.local`.

### `DEEPSEEK_API_KEY` — **главный секрет AI**

- **Описание:** API-ключ [DeepSeek](https://platform.deepseek.com/) для chat completions.
- **Где используется:**
  - `supabase/functions/ai-chat` — AI-чат (stream + summary)
  - `supabase/functions/ai-daily-quote` — «Мысль дня» на главной
  - `supabase/functions/ai-test` — smoke-тест без БД
- **Секрет:** **да.** Только на сервере, никогда в Expo/Vercel client env.
- **Обязателен:** для работы AI-функций.

### `AI_PROVIDER`

- **Описание:** идентификатор провайдера LLM (сейчас только DeepSeek).
- **Default:** `deepseek`
- **Файл:** `supabase/functions/_shared/ai/config.ts`

### `AI_MODEL`

- **Описание:** модель DeepSeek для чата и цитат.
- **Default:** `deepseek-chat`
- **Пример override:** `deepseek-chat`

### `AI_MAX_INPUT_MESSAGES`

- **Описание:** сколько последних сообщений чата отправлять в prompt (вместе со summary).
- **Default:** `10`

### `AI_MAX_OUTPUT_TOKENS`

- **Описание:** максимум токенов в ответе AI-чата.
- **Default:** `500`

### `AI_SUMMARY_THRESHOLD`

- **Описание:** после скольких новых сообщений запускать сжатие истории в summary.
- **Default:** `80`

### `AI_SUMMARY_KEEP_LAST`

- **Описание:** сколько последних сообщений всегда оставлять «сырыми» (не в summary).
- **Default:** `10`

### `AI_DAILY_LIMIT`

- **Описание:** лимит AI-сообщений в чате на пользователя за UTC-день (см. `ai_usage_events`, feature `ai_chat`).
- **Default:** `10`

### `AI_DAILY_QUOTE_LIMIT`

- **Описание:** сколько раз в **локальный** календарный день можно сгенерировать/обновить «Мысль дня» (feature `ai_daily_quote`).
- **Default:** `8`

### `AI_DAILY_QUOTE_MAX_TOKENS`

- **Описание:** максимальная длина ответа для цитаты дня.
- **Default:** `120`

### Автоматически в Edge Runtime (не задавать вручную)

Supabase подставляет в каждую Edge Function:

| Переменная | Описание |
| --- | --- |
| `SUPABASE_URL` | URL проекта |
| `SUPABASE_ANON_KEY` | Anon key (клиент создаётся с JWT пользователя из `Authorization`) |

Используется в `ai-chat/index.ts`, `ai-daily-quote/index.ts` для `createClient(...)` с пользовательским токеном.

> **Service Role key** в Edge Functions этого проекта **не используется** — доступ к данным идёт от имени пользователя через JWT + RLS.

---

## 3. Локальная разработка и скрипты

### `.env` (корень репозитория)

Типичное содержимое для app + скриптов:

```env
EXPO_PUBLIC_SUPABASE_URL=https://mcuvozjlvifdhihqwosh.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

### `supabase/.env.local`

Только для локального запуска Edge Functions (`supabase functions serve`):

```env
DEEPSEEK_API_KEY=sk-...
AI_MODEL=deepseek-chat
```

Шаблон: `supabase/.env.local.example`

### Миграции БД (`scripts/apply-supabase-migrations.mjs`)

| Переменная | Описание |
| --- | --- |
| `DATABASE_URL` или `SUPABASE_DB_URL` | Полная PostgreSQL connection string |
| `SUPABASE_DB_PASSWORD` | Пароль `postgres` (скрипт соберёт URL к `db.mcuvozjlvifdhihqwosh.supabase.co`) |

**Секрет:** да (полный доступ к БД). Только на машине разработчика / CI, не в приложении.

### Тест Edge Functions (`scripts/test-ai-chat-function.mjs`, `test-ai-test-function.mjs`)

| Переменная | Описание |
| --- | --- |
| `SUPABASE_ACCESS_TOKEN` | `access_token` из сессии залогиненного пользователя (временный JWT) |
| `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` | как в клиенте |

---

## 4. Vercel (web-сборка)

Задаются в [Vercel Dashboard](https://vercel.com) → проект `bailyq_app`:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`

Сборка: `npm run build:web` → статика в `dist/`. См. `MOBILE_RELEASE.md`, `README.md`.

`VERCEL_OIDC_TOKEN` и подобные — выдаются CLI автоматически, в репозиторий не добавлять.

---

## 5. EAS / Google Play

Секреты **не хранятся в env-файлах репозитория**:

- **EAS Build** — аккаунт Expo (`eas login`), credentials в Expo cloud.
- **Google Play submit** — service account JSON настраивается один раз через `eas submit` (хранится в EAS).
- **EAS Update** — project ID в `app.json` → `extra.eas.projectId` (не секрет).

Workflow: `.eas/workflows/deploy-android-closed.yml` (push в `main`).

---

## 6. Чего не должно быть в клиенте

| Нельзя в Expo / Vercel public env | Почему |
| --- | --- |
| `DEEPSEEK_API_KEY` | Полный доступ к LLM API, списание средств |
| Supabase **service_role** key | Обход RLS |
| `DATABASE_URL` / пароль БД | Прямой доступ к Postgres |
| Google Play service account JSON | Публикация в Store |

---

## 7. Быстрая настройка AI с нуля

1. Получить ключ на [platform.deepseek.com](https://platform.deepseek.com/).
2. Задать секрет в Supabase:
   ```bash
   npx supabase secrets set DEEPSEEK_API_KEY=sk-... --project-ref mcuvozjlvifdhihqwosh
   ```
3. Опционально:
   ```bash
   npx supabase secrets set AI_DAILY_LIMIT=15 AI_DAILY_QUOTE_LIMIT=10 --project-ref mcuvozjlvifdhihqwosh
   ```
4. Задеплоить функции:
   ```bash
   npx supabase functions deploy ai-chat --project-ref mcuvozjlvifdhihqwosh
   npx supabase functions deploy ai-daily-quote --project-ref mcuvozjlvifdhihqwosh
   ```

---

## 8. Связанные документы

- [`README.md`](./README.md) — локальный запуск и Vercel
- [`MOBILE_RELEASE.md`](./MOBILE_RELEASE.md) — EAS, Google Play, OTA
- [`ai.md`](./ai.md) — архитектура AI-чата
- [`supabase/.env.local.example`](./supabase/.env.local.example) — шаблон для локальных Edge Functions
