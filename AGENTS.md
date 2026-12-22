# AGENTS.md

Spirits is a vanilla HTML/CSS/JS encrypted mood-journal PWA (no package manager, build step, framework, or runtime dependencies). All app code lives in `app.js` (one IIFE, ~2500 lines), `index.html`, `style.css`, and `sw.js`; tests live in `test/` and use Node's built-in `node:test`. There are no source maps or generated files.

## Dev and verification

- Serve locally with any static server, e.g. `python3 -m http.server 8000`. `app.js` only registers the service worker when `location.protocol !== "file:"`, and Supabase auth needs an allowed origin.
- Run `node --test test/app.test.js` for pure-helper and optimistic-concurrency tests. The tests load `app.js` in a VM with a minimal DOM stub, so keep the final `initialize();` call at the end of the IIFE. There is no lint/typecheck command; check syntax with `node --check app.js` and `node --check sw.js`, and verify browser-facing changes in a browser.
- Deployment target is GitHub Pages at `https://wito-code.github.io/spirits/`; this exact URL is hardcoded as `REDIRECT_URL` in `app.js` and must match Supabase Authentication redirect settings (see `SUPABASE.md`).

## Architecture and gotchas

- `index.html` has fixed `id`s; `app.js` caches them in the `elements` object at startup. Add new DOM elements to both, and keep the element map exhaustive — missing elements cause null-reference failures during `initialize()`.
- All persistence goes through Supabase (`public.profiles`, `public.entries`). There are no migrations and no SQL in this repo; do not drop/reinitialize tables.
- Daily entry and schema writes in `entries` use optimistic concurrency: updates are filtered on the loaded `updated_at`, inserts reject duplicate-key conflicts, and row deletes filter on `updated_at`. Keep these conditional writes and surface conflicts as reload errors instead of reverting to unconditional upserts/deletes.
- Entries are AES-GCM encrypted client-side with a per-user Master Key. `entries.entry_date = "0001-01-01"` is a sentinel row holding the encrypted custom field schema; never treat it as a daily entry (`SCHEMA_ENTRY_DATE` guards this in many places).
- Keep `ENCRYPTION_VERSION` (1) in sync with `entries.encryption_version` and the `version` field inside decrypted payloads. Changing crypto/format requires backward compatibility or explicit version handling; `SUPABASE.md` documents the wrap layout.
- Never put a `service_role` key in `app.js` or the repo. `SUPABASE_URL` / `SUPABASE_ANON_KEY` are the publishable values at the top of `app.js`; `initialize()` checks for placeholder strings to detect unconfigured projects.
- `sw.js` precaches an explicit `APP_SHELL` (including self-hosted fonts and the vendored Supabase client) under `CACHE_NAME = "spirits-shell-v11"`. All same-origin GET requests are stale-while-revalidate: cached assets (and offline navigations fall back to `./index.html`) display immediately while the network refresh updates the cache for the next launch. Bump `CACHE_NAME` when changing the shell list. Fonts live in `fonts/` and are loaded via `@font-face` in `style.css`; the network has no Google Fonts dependency. PWA icons are PNG 192/512 with maskable variants plus `apple-touch-icon.png`; when replacing them, update `manifest.json`, `index.html`, `APP_SHELL`, and `CACHE_NAME` together.
- Dates are stored as local `YYYY-MM-DD` keys. `dayForEntry()` treats local times before 2:00 AM as the previous day; avoid UTC-based date conversions except where already handled (`previousDateKey`).
- Legacy data compatibility is deliberate: `migrateRecord()` maps `grade` to `mood`, `LEGACY_MOOD_COLORS` remaps old palette hexes, and `loadCloudEntries()` auto-persists schema and record migrations. Preserve these when changing field types or colors.
- Field schema supports types `mood`, `scale`, `yesno`, `text` via `normalizeSchema()`; retired fields stay in the schema with `deletedFromForm: true` rather than being deleted so historical data remains viewable.
- Auth/unlock flow: password wraps Master Key in `profiles`; a device-only PIN wraps the Master Key in `localStorage` under `spirits-device-key:<userId>`; a 16-char Recovery Key can re-wrap the Master Key after password reset. Password recovery for an account with no encryption keys updates the password and starts first-time encryption setup (with a logout escape) instead of demanding a Recovery Key. Locking (`visibilitychange` to hidden, logout, failed unlock) clears decrypted state and the in-memory key — don't cache plaintext journal data anywhere.
- `index.html` loads the vendored `vendor/supabase-js-2.121.0.min.js` from the same origin with a SHA-384 `integrity` hash; when upgrading, replace the vendored file, update the filename/reference, and recompute the hash together. If the script fails to load, `app.js` shows a library-load error rather than a config warning.
- `SUPABASE.md` is the source for DB/auth configuration assumptions; keep it consistent if changing key wraps or redirect behavior.
