# Mobile Release Setup

## What is automated in the repo

- `preview` Android builds stay installable as internal `apk`
- `production` Android builds use `aab`
- every `main` push triggers EAS Workflow `.eas/workflows/deploy-android-internal.yml`
- `production` submit goes to Google Play `internal` track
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
2. Open `Testing` -> `Internal testing`.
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
