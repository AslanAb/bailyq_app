# Mobile Release Setup

## What is automated in the repo

- `preview` Android builds stay installable as internal `apk`
- `production` Android builds use `aab`
- every `main` push triggers EAS Workflow `.eas/workflows/deploy-android-closed.yml`
- `production` submit goes to Google Play closed testing track (`alpha`)
- `production` builds auto-increment Android `versionCode`
- the app checks:
  - store version policy from Supabase
  - OTA update availability from EAS Update

## One-time Expo setup

1. Log in locally:
   ```bash
   eas login
   ```
2. Configure EAS Update if the project has never used it before:
   ```bash
   eas update:configure
   ```
3. Publish the first production update branch once:
   ```bash
   npm run update:production -- --message "Initial production channel"
   ```
4. Optionally publish the preview channel too:
   ```bash
   npm run update:preview -- --message "Initial preview channel"
   ```

## One-time Google Play setup

1. Create the app in Google Play Console.
2. Open `Testing` -> `Closed testing`.
3. Add tester emails or a Google Group with testers.
4. Complete the store listing minimum requirements Google Play asks for.
5. Create a service account with Google Play Android Developer API access.
6. In Expo, run:
   ```bash
   eas submit -p android --profile production
   ```
   Follow the prompts once to connect Google Play credentials to EAS.

## One-time Supabase setup for the in-app version modal

Create a public table that the app can read without login:

```sql
create table if not exists public.app_version_policies (
  platform text primary key check (platform in ('android', 'ios')),
  minimum_supported_version text not null,
  latest_version text,
  force_update boolean not null default false,
  title text,
  message text,
  store_url text,
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.app_version_policies enable row level security;

drop policy if exists "app version policies are readable by everyone"
on public.app_version_policies;

create policy "app version policies are readable by everyone"
on public.app_version_policies
for select
to anon, authenticated
using (true);

insert into public.app_version_policies (
  platform,
  minimum_supported_version,
  latest_version,
  force_update,
  title,
  message,
  store_url
)
values (
  'android',
  '1.0.0',
  '1.0.0',
  false,
  'Доступна новая версия',
  'В Google Play опубликована свежая версия приложения.',
  'https://play.google.com/store/apps/details?id=com.bailyq.app'
)
on conflict (platform) do update
set
  minimum_supported_version = excluded.minimum_supported_version,
  latest_version = excluded.latest_version,
  force_update = excluded.force_update,
  title = excluded.title,
  message = excluded.message,
  store_url = excluded.store_url,
  updated_at = timezone('utc', now());
```

How to use it:

- increase `latest_version` when you want to recommend an update
- increase `minimum_supported_version` when you want to force an update
- set `force_update = true` when the modal must block the app until update

## Release commands

- Preview build:
  ```bash
  npm run build:android:preview
  ```
- Production build only:
  ```bash
  npm run build:android:production
  ```
- Production build plus Google Play submit:
  ```bash
  npm run release:android
  ```
- Production OTA update:
  ```bash
  npm run update:production -- --message "Your message"
  ```

## Recommended release rules

- Use `EAS Update` only for JS/UI/business-logic changes that do not require a new native binary.
- Use a new `production` build for Expo SDK upgrades, native module changes, permissions, icons, splash, or anything touching native runtime.
- Bump `expo.version` in `app.json` for every store release so store versions and `runtimeVersion` stay aligned.

## Android signing and credentials

There are **two different credential types**. Do not mix them up.

### 1. App signing keystore (EAS Build)

Used to sign the `.aab` file.

- Managed remotely by **EAS** (`eas credentials -p android`).
- `appVersionSource: remote` in `eas.json` — `versionCode` тоже на стороне EAS.
- Локальный `credentials.json` **не нужен** для облачных сборок.
- Если keystore пересоздавали через `eas credentials`, старый локальный `credentials.json` и `.jks` нужно **удалить**, а не обновлять вручную.

Проверить текущий upload key:

```bash
eas credentials -p android
```

После смены upload key в EAS — в Google Play Console выполните **Reset upload key** и загрузите новый `.pem` из EAS.

### 2. Google Play service account (EAS Submit)

Used only to upload builds to Play Console (`eas submit` / CI workflow).

- Настраивается один раз: `eas submit -p android --profile production`.
- JSON service account хранится в EAS, **не** в репозитории.
- Смена Android keystore **не требует** менять service account.

### Файлы, которые не коммитятся

См. `.gitignore`:

- `credentials.json` — устаревший локальный формат для keystore (не используется при EAS cloud build)
- `credentials/` — локальные `.jks`
- `keystore.txt` — заметки после `eas credentials` (храните только локально)
- `*.pem`, `*.jks`

### CI workflow

Push в `main` → `.eas/workflows/deploy-android-closed.yml`:

1. `eas build` (production, AAB)
2. `eas submit` → Google Play track `alpha` (Closed testing), `releaseStatus: completed`

## Web version (browser)

The same Expo codebase runs on web via React Native Web.

```bash
npm run web           # local dev
npm run build:web     # static export to dist/
```

Deploy: `vercel.json` builds `dist/` on push. Legal pages live in `public/` and are copied into the export.

Mobile browser UX: max-width 480px column, viewport meta in `src/app/+html.tsx`, native `<input type="date">` on web for date pickers.

Required env on Vercel: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`.

Supabase Auth → add `https://bailyqapp.vercel.app` as Site URL and redirect allowlist.
