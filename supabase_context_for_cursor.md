# Финансовое приложение — Supabase контекст для Cursor

Этот файл нужен, чтобы Cursor/ChatGPT понимал текущую архитектуру Supabase для мобильного приложения на Expo + Supabase.

## Цель приложения

Приложение должно отвечать пользователю на главный вопрос:

> Сколько денег я реально могу потратить сегодня в рамках текущего отчётного периода?

---

## Текущее состояние приложения (июнь 2026)

### Реализовано в мобильном клиенте

- Auth: email/password, регистрация, сброс пароля
- Табы: **Главная**, **Доходы**, **Транзакции**, **Расходы**
- Профиль: никнейм, аватар (Storage `avatars`), день зарплаты, смена пароля
- Отчётные периоды (ОП): старт, смена даты начала, привязка транзакций по дате
- Главная аналитика через RPC `get_active_period_dashboard()` и `get_active_period_obligation_status()`
- EAS Build + auto-submit в Google Play Closed testing
- OTA через EAS Update (`production` channel)
- Публичные страницы: privacy policy, account deletion (Vercel)

### Ещё не реализовано / в планах

- Kaspi Red, отдельный модуль кредитов/рассрочек на главной
- «Могу ли себе это позволить?», расширенная аналитика
- Часть таблиц ниже — целевая модель; в проде используется упрощённая схема с `reporting_periods`, `transactions`, `obligations`

### Главная страница (актуальный UI)

```text
[Аватар → fullscreen]  Никнейм                    [⚙ профиль]

Текущий отчётный период + календарь

┌─ Можно сегодня ────────────── в след. дни ─┐
│  X ₸                            X ₸/день   │
└────────────────────────────────────────────┘

┌─ Свободные деньги ────┬─ Баланс ────────────┐
│  X ₸                  │  X ₸                │
│  N дн. до зарплаты    │  остаток ранее …    │
└───────────────────────┴─────────────────────┘

Движение за период:
  Доходы          | Общие расходы
  Обычные расходы | ОП (оплачено, осталось …)

Обязательные платежи — первые 3, остальные по кнопке «Показать ещё»
```

Ключевые поля дашборда (`HomeDashboard`):

- `todaySpendable`, `nextDaysSpendable` — лимиты на сегодня и следующие дни
- `freeMoney`, `currentBalance`, `openingBalance`
- `incomeTotal`, `ordinaryExpensesTotal`, `obligationsPaidTotal`, `obligationsRemainingTotal`
- `daysUntilNextSalary`, `nextSalaryDateLabel` — из `financial_settings.salary_day_of_month` и даты начала ОП

Аватар: `getAvatarPublicUrl(path, cacheKey)` — public URL + `?v=` для сброса кэша.

---

## Цель приложения (продукт)

Приложение должно отвечать пользователю на главный вопрос:

> Сколько денег я реально могу потратить сегодня, не залезая в обязательные платежи, кредиты, рассрочки и будущую нагрузку?

Расширенный список на главной (кредиты, Kaspi Red) — **целевой**, пока не выведен в UI.

Главная страница в продуктовом видении также включает:

- аватарку пользователя;
- никнейм;
- сколько можно потратить сегодня;
- текущий баланс;
- свободные деньги;
- обязательные платежи;
- кредиты/рассрочки;
- нагрузку Kaspi Red.

---

## Основной принцип архитектуры

Мы разделили данные на несколько типов:

1. **Профиль пользователя** — никнейм, аватарка.
2. **Финансовые настройки** — баланс, валюта, неприкосновенный остаток.
3. **Доходы**:
   - основная зарплата отдельно через `salary_history`;
   - дополнительные доходы через `income_sources`;
   - фактические поступления через `transactions`.
4. **Расходы**:
   - фактические бытовые расходы через `transactions`;
   - обязательные платежи через `mandatory_expenses`;
   - кредиты/рассрочки через `debt_obligations`;
   - Kaspi Red отдельно через `kaspi_red_purchases` и `kaspi_red_installments`.
5. **Справочники**:
   - `income_source_types`;
   - `expense_categories`.

---

# Уже принятая структура таблиц

## 1. `income_source_types`

Системный справочник типов дополнительных доходов.

Пользователь НЕ должен свободно создавать свои типы доходов, иначе аналитика станет грязной.  
Типы доходов фиксированные и используются для аналитики.

Примеры:

- Фриланс → `freelance`
- Почасовой доход → `hourly`
- Премия → `bonus`
- Кэшбэк → `cashback`
- Подарок → `gift`
- Возврат долга → `debt_return`
- Другое → `other`

Поля:

```txt
id
title
slug
icon
color
sort_order
is_active
created_at
updated_at
```

Логика:

- `slug` используется для аналитики;
- `title` можно показывать в интерфейсе;
- `icon` и `color` пригодятся для UI;
- `is_active = false` скрывает тип из селектора.

---

## 2. `income_sources`

Личные источники дополнительных доходов пользователя.

Пример:

```txt
Название: Преподавание математики
Тип: Почасовой доход
```

Или:

```txt
Название: Лендинги для клиентов
Тип: Фриланс
```

Поля:

```txt
id
user_id
title
description
is_active
created_at
updated_at
type_id
```

Связи:

```txt
income_sources.user_id → auth.users.id
income_sources.type_id → income_source_types.id
```

Важная логика:

- `user_id` нужен, чтобы каждый пользователь видел только свои источники дохода.
- `type_id` нужен для аналитики.
- Пользователь свободно пишет `title`, но тип выбирает из системного справочника.

---

## 3. `salary_history`

История изменения основной зарплаты.

Зарплата НЕ хранится в `income_sources`, потому что это отдельная регулярная финансовая база.

Пример:

```txt
650 000 ₸ действует с 2026-05-01
750 000 ₸ действует с 2026-07-01
```

Поля:

```txt
id
user_id
amount
effective_from_month
payout_day_from
payout_day_to
comment
created_at
updated_at
```

Логика:

- `effective_from_month` всегда первое число месяца.
- Если зарплата повысилась, старую запись НЕ редактируем.
- Добавляем новую запись с новой датой действия.
- Приложение берет последнюю запись, где:

```sql
effective_from_month <= нужный_месяц
```

Например, чтобы узнать зарплату за август 2026:

```sql
select *
from public.salary_history
where user_id = auth.uid()
  and effective_from_month <= '2026-08-01'
order by effective_from_month desc
limit 1;
```

Поля `remaining_months`, `source_id`, `end_month` здесь НЕ нужны.

---

## 4. `transactions`

Фактические операции: деньги реально пришли или реально ушли.

Сюда идут:

- зарплата, когда реально пришла;
- доп. доходы, когда реально пришли;
- обычные бытовые расходы;
- оплата подписок;
- оплата кредита/рассрочки;
- оплата Kaspi Red.

Поля:

```txt
id
user_id
type
amount
income_source_id
expense_category_id
title
category
comment
transaction_date
created_at
updated_at
```

Логика:

```txt
type = income  → доход
type = expense → расход
```

`amount` всегда положительный. Направление определяется через `type`.

### Для доходов

```txt
type = income
income_source_id = id источника доп. дохода
expense_category_id = null
```

Пример:

```txt
30 000 ₸ от преподавания
```

### Для зарплаты

```txt
type = income
income_source_id = null
title = Зарплата
```

Зарплата не является `income_source`, потому что плановая зарплата ведется через `salary_history`.

### Для расходов

```txt
type = expense
income_source_id = null
expense_category_id = id категории расхода
```

Поле `category text` можно оставить временно для совместимости, но в новом коде лучше использовать `expense_category_id`.

---

## 5. `expense_categories`

Справочник категорий расходов.

Нужен для селектора и аналитики расходов.

Примеры категорий:

- Продукты
- Кофе
- Такси
- Сигареты
- Алкоголь
- Посиделки
- Одежда
- Здоровье
- Аптека
- Дом
- Подарки
- Дал в долг
- Подписки
- Кредиты и рассрочки
- Kaspi Red
- Другое

Поля:

```txt
id
user_id
title
slug
icon
color
is_system
is_active
created_at
updated_at
```

Логика:

```txt
user_id = null + is_system = true → системная категория для всех
user_id = user.id + is_system = false → личная категория пользователя
```

В MVP можно использовать только системные категории.

В `transactions` сохраняется не название категории, а:

```txt
expense_category_id
```

Это нужно, чтобы аналитика не ломалась из-за разных названий вроде:

```txt
Кофе
кофе
Coffee
капучино
```

---

## 6. `mandatory_expenses`

Обязательные платежи.

Сюда входят:

- ChatGPT;
- Cursor;
- YouTube Premium;
- Яндекс Плюс;
- интернет;
- телефон;
- зал;
- аренда;
- другие обязательные платежи.

Может быть:

- ежемесячный платеж;
- одноразовый обязательный платеж.

Поля:

```txt
id
user_id
title
amount
category_id
is_one_time
payment_day
due_date
start_date
end_date
is_active
comment
created_at
updated_at
```

Логика:

```txt
is_one_time = false → ежемесячный платеж
is_one_time = true  → одноразовый обязательный платеж
```

Для ежемесячного платежа:

```txt
payment_day обязателен
due_date = null
```

Пример:

```txt
Яндекс Плюс
2 000 ₸
каждое 15 число
is_one_time = false
```

Для одноразового платежа:

```txt
due_date обязателен
payment_day = null
```

Пример:

```txt
Ремонт телефона
35 000 ₸
25 мая 2026
is_one_time = true
```

Когда ежемесячный платеж оплачен, создается запись в `transactions`, но `mandatory_expenses` остается активной.

Когда одноразовый платеж оплачен, создается `transaction`, а `mandatory_expenses.is_active` можно сделать `false`.

---

## 7. `debt_obligations`

Кредиты и рассрочки с равными ежемесячными платежами.

Кредиты и рассрочки объединены, потому что для приложения важна финансовая нагрузка:

```txt
ежемесячный платеж
день платежа
с какого месяца начался
сколько месяцев всего
```

Поля:

```txt
id
user_id
title
type
monthly_payment
payment_day
start_month
total_months
category_id
is_active
comment
created_at
updated_at
```

`type`:

```txt
credit      → кредит
installment → рассрочка
```

Поля `remaining_months` и `end_month` НЕ нужны, потому что они вычисляются.

```txt
end_month = start_month + total_months - 1 месяц
remaining_months = вычисляется по текущей дате
```

Если `total_months = null`, значит платеж активен, пока пользователь вручную не сделает `is_active = false`.

Пример:

```txt
Рассрочка Kaspi — телефон
25 000 ₸
каждое 5 число
start_month = 2026-06-01
total_months = 12
type = installment
```

---

## 8. Kaspi Red

Kaspi Red работает как набор маленьких рассрочек.

Покупка через Kaspi Red НЕ уменьшает текущий баланс сразу.  
Она создает будущую нагрузку на 3 или 4 месяца.

У пользователя Red на 4 месяца.

Пример:

```txt
Snickers — 1 200 ₸
4 месяца
→ 300 ₸
→ 300 ₸
→ 300 ₸
→ 300 ₸
```

Также любую покупку можно закрыть досрочно.

Для Red нужны 2 таблицы:

```txt
kaspi_red_purchases
kaspi_red_installments
```

---

### 8.1. `kaspi_red_purchases`

Хранит саму покупку.

Поля:

```txt
id
user_id
title
total_amount
category_id
purchase_date
installments_count
is_closed
closed_at
closure_transaction_id
comment
created_at
updated_at
```

Логика:

- `installments_count` обычно 4, но может быть 3 или 4.
- `is_closed = true`, если покупка закрыта полностью.
- `closure_transaction_id` связывает досрочное закрытие с расходом в `transactions`.

Пример:

```txt
title = Snickers
total_amount = 1200
purchase_date = 2026-05-14
installments_count = 4
```

---

### 8.2. `kaspi_red_installments`

Хранит график платежей по каждой покупке.

Поля:

```txt
id
user_id
purchase_id
installment_number
due_month
payment_day
amount
status
paid_at
payment_transaction_id
created_at
updated_at
```

Статусы:

```txt
pending      → ожидает оплаты
paid         → оплачен обычным месячным платежом
closed_early → закрыт досрочно
cancelled    → отменен
```

Пример для Snickers:

```txt
1 платеж: 2026-06-01 — 300 ₸ — pending
2 платеж: 2026-07-01 — 300 ₸ — pending
3 платеж: 2026-08-01 — 300 ₸ — pending
4 платеж: 2026-09-01 — 300 ₸ — pending
```

---

## Как считается месячная нагрузка Kaspi Red

Не храним отдельное поле вроде:

```txt
red_monthly_payment
```

Вместо этого считаем из `kaspi_red_installments`:

```sql
select
  due_month,
  sum(amount) as total_amount
from public.kaspi_red_installments
where user_id = auth.uid()
  and status = 'pending'
group by due_month
order by due_month;
```

Если покупка закрыта досрочно, ее будущие платежи получают статус `closed_early`, и они автоматически перестают участвовать в расчете.

---

## Автоматическое создание платежей Kaspi Red

При создании записи в `kaspi_red_purchases` желательно через trigger автоматически создавать строки в `kaspi_red_installments`.

Пример:

```txt
Создали покупку Snickers 1200 ₸ на 4 месяца
→ база сама создала 4 платежа по 300 ₸
```

Если сумма не делится ровно, последний платеж добирает остаток:

```txt
1000 / 3 = 333, 333, 334
```

---

## Досрочное закрытие Kaspi Red

Логика:

1. Считаем сумму всех `pending` платежей по покупке.
2. Создаем расход в `transactions`.
3. Все будущие платежи этой покупки переводим в `closed_early`.
4. Покупку помечаем `is_closed = true`.

После этого месячная нагрузка Red автоматически уменьшается, потому что расчет идет только по `status = 'pending'`.

---

## 9. `financial_settings`

Финансовые настройки пользователя.

Поля:

```txt
id
user_id
currency
current_balance
safety_buffer
salary_planning_mode
kaspi_red_installments_count
kaspi_red_payment_day
created_at
updated_at
```

Важно:

- `reserve_days` решили НЕ использовать.
- Вместо него есть понятный `safety_buffer`.

### `current_balance`

Фактический текущий баланс пользователя.

Когда создается обычный расход:

```txt
current_balance уменьшается
```

Когда создается доход:

```txt
current_balance увеличивается
```

Покупка Kaspi Red НЕ уменьшает `current_balance` сразу.  
Баланс уменьшается только при оплате Red или досрочном закрытии.

### `safety_buffer`

Неприкосновенный остаток.

Пример:

```txt
Баланс: 180 000 ₸
safety_buffer: 30 000 ₸
Свободно до учета обязательных расходов: 150 000 ₸
```

### `salary_planning_mode`

Поскольку зарплата приходит примерно с 1 по 10 число, нужен режим расчета:

```txt
conservative → считать по последнему дню диапазона
optimistic   → считать по первому дню диапазона
middle       → брать середину диапазона
```

Для MVP лучше:

```txt
conservative
```

### `kaspi_red_installments_count`

По умолчанию:

```txt
4
```

Пользователь может поменять на 3, если у него Red на 3 месяца.

---

## 10. `profiles`

Профиль пользователя.

Поля:

```txt
id
user_id
nickname
avatar_path
created_at
updated_at
```

`avatar_path` хранит путь к файлу в Supabase Storage, а не саму картинку.

---

# Supabase Storage для аватарок

Аватарку НЕ хранить в Postgres.

Нужно создать bucket:

```txt
Storage → New bucket → avatars
```

Для MVP можно сделать bucket public.

Файл хранить так:

```txt
avatars/{user_id}/avatar.jpg
```

В таблице `profiles` хранить:

```txt
avatar_path = {user_id}/avatar.jpg
```

Показ аватарки:

```ts
const { data } = supabase.storage
  .from('avatars')
  .getPublicUrl(profile.avatar_path);

const avatarUrl = `${publicUrl}?v=${cacheKey}`;
```

---

# Логика главной страницы

> **Устаревший блок ниже описывает целевую модель с `mandatory_expenses` / `debt_obligations`.**  
> **Фактическая реализация:** отчётный период + RPC `get_active_period_dashboard()` — см. раздел «Текущее состояние приложения» в начале файла.

Главная (целевой вариант, частично не в UI):

```txt
[Аватар] Никнейм

Можно сегодня:
X ₸

Баланс:
X ₸

Свободные деньги:
X ₸

Обязательные платежи:
X ₸

Кредиты/рассрочки:
X ₸

Kaspi Red:
X ₸
```

---

## Формула свободных денег

```txt
Свободные деньги =
current_balance
- mandatory_expenses до зарплаты
- debt_obligations до зарплаты
- kaspi_red_installments до зарплаты
- safety_buffer
```

---

## Формула дневного лимита

```txt
Можно сегодня =
Свободные деньги / количество дней до плановой даты зарплаты
```

Плановая дата зарплаты определяется через:

```txt
salary_history.payout_day_from
salary_history.payout_day_to
financial_settings.salary_planning_mode
```

---

# Важные правила для кода

## 1. `user_id` обязателен почти во всех пользовательских таблицах

Потому что каждый пользователь должен видеть только свои данные.

RLS обычно такая:

```sql
using (auth.uid() = user_id)
```

---

## 2. Не группировать аналитику по пользовательским названиям

Плохо:

```sql
group by income_sources.title
```

Лучше:

```sql
group by income_source_types.slug
```

Плохо:

```sql
group by transactions.category
```

Лучше:

```sql
group by expense_categories.slug
```

---

## 3. `updated_at` обновляется через trigger

Есть общая функция:

```sql
public.set_updated_at()
```

Она автоматически обновляет `updated_at` при каждом update.

---

## 4. `transactions.amount` всегда положительный

Доход/расход определяется через:

```txt
type = income
type = expense
```

---

## 5. Покупка Kaspi Red — не `transaction`

Покупка через Red не уменьшает баланс сейчас.  
Она создает будущие платежи.

`transaction` создается только когда:

```txt
оплатили месячный Red
или закрыли покупку досрочно
```

---

# Что делать дальше в приложении

### Уже сделано

1. Главная страница (дашборд ОП).
2. Настройки профиля.
3. Доходы, транзакции, расходы, обязательные платежи.
4. Отчётные периоды, opening balance, EAS release pipeline.

### Следующие приоритеты

1. Кредиты / рассрочки (отдельный экран или блок на главной).
2. Kaspi Red.
3. «Могу ли себе это позволить?»
4. Расширенная аналитика (категории, plan vs fact).
5. Onboarding после регистрации.

---

# Минимальный MVP-сценарий

Пользователь должен уметь:

1. Залогиниться.
2. Указать никнейм.
3. Указать баланс.
4. Указать зарплату.
5. Добавить обязательные платежи.
6. Добавить кредиты/рассрочки.
7. Добавить обычный расход.
8. Добавить покупку через Kaspi Red.
9. Увидеть на главной:
   - баланс;
   - свободные деньги;
   - сколько можно потратить сегодня.
