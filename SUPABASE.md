# Supabase setup

## Database

The app uses the existing `public.profiles` and `public.entries` tables. This feature requires no table changes or SQL migration; do not drop or reinitialize existing tables.

## Security invariants

Both `profiles` and `entries` must keep Row Level Security enabled. Every policy must restrict access to `auth.uid() = user_id`; `profiles` needs select/insert/update, while `entries` needs select/insert/update/delete. `entries` also relies on its primary key `(user_id, entry_date)` for upserts. Do not add public or anon policies, and do not weaken these checks.

The browser stores only AES-GCM-wrapped Master Keys in `profiles`; entries contain encrypted JSON ciphertext, an IV, and an encryption version. The password and Recovery Key wraps use separate random salts and IVs with PBKDF2-SHA-256 (310,000 iterations). The app never sends readable journal values or field definitions to Supabase. The encrypted field schema uses `entries.entry_date = '0001-01-01'`; this requires no database schema or SQL migration. Keep `encryption_version` and the payload's JSON `version` when evolving formats.

## App configuration

Keep the project's URL and publishable key (or legacy anon key) in `SUPABASE_URL` and `SUPABASE_ANON_KEY` at the top of `app.js`. Never put a `service_role` key in the browser app. In **Authentication → URL Configuration**, set the Site URL to `https://wito-code.github.io/spirits/` and add that same URL to the allowed redirect URLs so email confirmation and password recovery return to Journal. The app uses that exact URL for `emailRedirectTo` and password-reset `redirectTo`.

Email/password sessions persist in the browser and refresh automatically. On a trusted device, a device-only 4-digit PIN unlocks a locally encrypted copy of the Master Key; the PIN is never stored in plaintext or sent to Supabase. Device PIN wrappers must carry the current `version: 2`, `pinLength: 4` metadata and high-iteration KDF fields; unsupported or legacy wrappers are ignored so account-password unlock can prompt for a new 4-digit PIN. Locking clears decrypted journal data and the in-memory key, while logout removes the trusted-device PIN wrapper. New devices and failed PIN unlocks fall back to the account password; the Recovery Key can unlock the Master Key after a password reset and re-wrap it under the new password. The cloud-stored Master Key remains protected by the high-iteration password and Recovery Key wraps in `profiles`.

Use `https://wito-code.github.io/spirits/` as the Site URL and allowed redirect URL in Supabase Authentication settings. The app uses that exact URL for email confirmation and password recovery redirects.
