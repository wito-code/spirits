# Supabase setup

## Database

In the Supabase SQL Editor, run this SQL:

```sql
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  pin_hash text,
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can create their own profile" on public.profiles;
create policy "Users can create their own profile"
  on public.profiles for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create table if not exists public.entries (
  user_id uuid not null references auth.users (id) on delete cascade,
  entry_date date not null,
  mood smallint not null check (mood between 1 and 6),
  work_intensity smallint check (work_intensity between 1 and 5),
  social_intensity smallint check (social_intensity between 1 and 5),
  chakra_struggle text check (chakra_struggle in ('yes', 'no')),
  master_presence smallint check (master_presence between 1 and 5),
  satsang_intensity smallint check (satsang_intensity between 1 and 5),
  sleep_hours numeric(4, 1) check (sleep_hours between 0 and 24),
  journal_details text check (char_length(journal_details) <= 1000),
  updated_at timestamptz not null default now(),
  primary key (user_id, entry_date)
);

alter table public.entries enable row level security;

drop policy if exists "Users can read their own entries" on public.entries;
create policy "Users can read their own entries"
  on public.entries for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own entries" on public.entries;
create policy "Users can create their own entries"
  on public.entries for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own entries" on public.entries;
create policy "Users can update their own entries"
  on public.entries for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own entries" on public.entries;
create policy "Users can delete their own entries"
  on public.entries for delete
  to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.entries to authenticated;
```

## App configuration

Copy your project's URL and publishable key (or legacy anon key) into `SUPABASE_URL` and `SUPABASE_ANON_KEY` at the top of `app.js`. Never put a `service_role` key in the browser app. In **Authentication → URL Configuration**, set the Site URL to `https://wito-code.github.io/spirits/` and add that same URL to the allowed redirect URLs so email confirmation and password recovery return to Spirits.

Email/password sessions persist in the browser and refresh automatically. New accounts set a PIN after sign-up when email confirmation is disabled, or on first login otherwise. JSON export/import remains available as a portable backup.
