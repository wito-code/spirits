# Supabase setup

## Database

**First-time setup only:** this script permanently drops existing `entries` and `profiles` tables and their data. Do not run it against an existing installation. This feature uses the existing table structure and requires no SQL migration.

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

The browser stores only AES-GCM-wrapped Master Keys in `profiles`; entries contain encrypted JSON ciphertext, an IV, and an encryption version. The password and Recovery Key wraps use separate random salts and IVs with PBKDF2-SHA-256 (310,000 iterations). The app never sends readable journal values or field definitions to Supabase. The encrypted field schema uses `entries.entry_date = '0001-01-01'`; this requires no database schema or SQL migration. Keep `encryption_version` and the payload's JSON `version` when evolving formats.

## App configuration

Keep the project's URL and publishable key (or legacy anon key) in `SUPABASE_URL` and `SUPABASE_ANON_KEY` at the top of `app.js`. Never put a `service_role` key in the browser app. In **Authentication → URL Configuration**, set the Site URL to `https://wito-code.github.io/spirits/` and add that same URL to the allowed redirect URLs so email confirmation and password recovery return to Spirits. The app uses that exact URL for `emailRedirectTo` and password-reset `redirectTo`.

Email/password sessions persist in the browser and refresh automatically. On a trusted device, a device-only PIN unlocks a locally encrypted copy of the Master Key; the PIN is never stored in plaintext or sent to Supabase. Locking clears decrypted journal data and the in-memory key, while logout removes the trusted-device PIN wrapper. New devices and failed PIN unlocks fall back to the account password; the Recovery Key can unlock the Master Key after a password reset and re-wrap it under the new password. The cloud-stored Master Key remains protected by the high-iteration password and Recovery Key wraps in `profiles`.

Use `https://wito-code.github.io/spirits/` as the Site URL and allowed redirect URL in Supabase Authentication settings. The app uses that exact URL for email confirmation and password recovery redirects.
