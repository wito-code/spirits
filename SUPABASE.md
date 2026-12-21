# Supabase setup

## Database

**Clean-slate setup:** this script permanently drops the existing `entries` and `profiles` tables and their data. It does not migrate legacy plaintext entries. Run it in the Supabase SQL Editor before deploying this version.

```sql
drop table if exists public.entries cascade;
drop table if exists public.profiles cascade;

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  encrypted_master_key text,
  master_key_iv text,
  master_key_salt text,
  master_key_iterations integer,
  recovery_encrypted_master_key text,
  recovery_key_iv text,
  recovery_key_salt text,
  recovery_key_iterations integer,
  encryption_version integer,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can create their own profile"
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users can delete their own profile"
  on public.profiles for delete to authenticated
  using ((select auth.uid()) = user_id);

create table public.entries (
  user_id uuid not null references auth.users (id) on delete cascade,
  entry_date date not null,
  ciphertext text not null,
  iv text not null,
  encryption_version integer not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, entry_date)
);

alter table public.entries enable row level security;

create policy "Users can read their own entries"
  on public.entries for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "Users can create their own entries"
  on public.entries for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "Users can update their own entries"
  on public.entries for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "Users can delete their own entries"
  on public.entries for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.entries to authenticated;
```

The browser stores only AES-GCM-wrapped Master Keys in `profiles`; entries contain encrypted JSON ciphertext, an IV, and an encryption version. The password and Recovery Key wraps use separate random salts and IVs with PBKDF2-SHA-256 (310,000 iterations). The app never sends readable journal values to Supabase. Keep `encryption_version` and the payload's JSON `version` when evolving formats.

## App configuration

Keep the project's URL and publishable key (or legacy anon key) in `SUPABASE_URL` and `SUPABASE_ANON_KEY` at the top of `app.js`. Never put a `service_role` key in the browser app. In **Authentication → URL Configuration**, set the Site URL to `https://wito-code.github.io/spirits/` and add that same URL to the allowed redirect URLs so email confirmation and password recovery return to Spirits. The app's `emailRedirectTo` and password-reset `redirectTo` remain the current page URL (`https://wito-code.github.io/spirits/` when hosted on GitHub Pages).

Email/password sessions persist in the browser and refresh automatically. A password is required to decrypt the Master Key after a fresh session; the Recovery Key can unlock it after a password reset and re-wrap it under the new password. Losing both permanently prevents access to encrypted entries. Daily field definitions are stored as an encrypted payload in the `entries` table at reserved date `0001-01-01`, so no schema changes are required.

There is no PIN-only unlock: a short PIN is not used as the cryptographic secret protecting the cloud-stored Master Key.
