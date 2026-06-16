# Zhaneko

Мобильное приложение для личных финансов на **Expo (React Native) + Supabase**.

Главный вопрос приложения: **сколько можно потратить сегодня**, не залезая в обязательные платежи и не обнулив баланс к зарплате.

- **Package:** `com.bailyq.app`
- **Backend:** Supabase (`mcuvozjlvifdhihqwosh`)
- **Сборки:** EAS Build + EAS Update
- **Публикация:** Google Play Closed testing (авто-submit при push в `main`)

## Стек

- Expo SDK 55, Expo Router, TypeScript
- Supabase Auth + Postgres + Storage
- TanStack Query, React Hook Form, NativeWind / Gluestack UI

## Локальный запуск

```bash
npm install
npx expo start
```

### Веб-версия в браузере

```bash
npm run web              # dev-сервер (Chrome / Safari на телефоне по IP)
npm run build:web        # статическая сборка в dist/
npm run preview:web      # локальный просмотр dist/
```

Деплой на **Vercel** уже настроен через `vercel.json`: push в репозиторий → сборка `dist/` → сайт.

- Приложение: `https://bailyqapp.vercel.app`
- Политика: `/privacy-policy`
- Удаление аккаунта: `/account-deletion`

В Supabase Dashboard → Authentication → URL Configuration добавьте:

- **Site URL:** `https://bailyqapp.vercel.app`
- **Redirect URLs:** `https://bailyqapp.vercel.app/**`

В Vercel → Project Settings → Environment Variables (для Production и Preview):

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`

Переменные окружения — в `.env` локально (не коммитится). Supabase URL и anon key подключаются в `src/lib/supabase.ts`.

## Структура

```text
src/app/              — экраны (Expo Router)
src/features/         — доменная логика (home, profile, income, expenses, …)
src/components/       — общие UI-компоненты
src/lib/              — supabase, форматирование, утилиты
supabase/migrations/  — SQL-миграции
.eas/workflows/       — CI: build + submit в Closed testing
public/account-deletion/  — страница удаления аккаунта (копируется в dist при сборке)
public/privacy-policy/    — политика конфиденциальности
```

## Экраны (реализовано)

| Экран | Описание |
| --- | --- |
| Главная | Лимиты «можно сегодня», баланс, движение за ОП, обязательные платежи |
| Доходы | Источники и категории доходов |
| Транзакции | История операций |
| Расходы | Обычные расходы и обязательные платежи (ОП) |
| Профиль | Никнейм, аватар, день зарплаты, пароль |

## Документация

- [`MOBILE_RELEASE.md`](./MOBILE_RELEASE.md) — сборки, Google Play, подпись, OTA
- [`supabase_context_for_cursor.md`](./supabase_context_for_cursor.md) — схема БД и бизнес-логика для AI/разработки

## Полезные команды

```bash
npm run web                         # веб в dev-режиме
npm run build:web                   # production static export
npm run build:android:preview       # APK для ручной установки
npm run build:android:production    # AAB для Google Play
npm run release:android             # production build + submit
npm run update:production -- --message "описание"  # OTA без нового билда
```

## Публичные страницы

- Политика: https://bailyqapp.vercel.app/privacy-policy/
- Удаление аккаунта: https://bailyqapp.vercel.app/account-deletion/
