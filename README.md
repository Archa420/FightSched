# Cīņu kalendārs

MMA, boxing and kickboxing events in Latvia and the Baltics. Latvian UI, dark only.

- Design source of truth: [`docs/prototype/cinu-kalendars.html`](docs/prototype/cinu-kalendars.html) — open it in a browser.
- Stack: Next.js 16 (App Router, Cache Components) · Supabase (Postgres, Auth, RLS, Storage, Realtime) · Vercel.
- Styles: `styles/tokens.css` and `styles/components.css` are ported verbatim from the prototype. Keep class names identical.

## Develop

```sh
pnpm install
cp .env.example .env.local
pnpm dev            # http://localhost:3000
pnpm test           # Vitest (runs in a non-Riga time zone on purpose)
pnpm build && pnpm e2e   # Playwright, desktop 1280 px + phone 390 px
pnpm exec supabase start # local Postgres/Auth (needs Docker)
```

All dates are stored as `timestamptz` and rendered in Europe/Riga via `lib/domain/lv.ts`.

## Database

Schema, row level security, scoring rules and views live in `supabase/migrations/`. The plan is in
[`docs/plan-database-admin.md`](docs/plan-database-admin.md).

```sh
pnpm exec supabase start        # local Postgres, Auth, Storage, Realtime (Docker)
pnpm db:seed                    # writes supabase/seed.sql from the demo data, dates moved to today
pnpm exec supabase db reset     # migrations + seed (wipes the local database)
pnpm db:test                    # pgTAP: RLS per role, scoring rules, demo purge
```

- The public site reads through `getData()` in `lib/data/source.ts`. With `DATA_SOURCE=db` it calls
  `public_snapshot()` as the public role (cached, tag `snapshot`); with `file` it reads the demo JSON.
- Records, win %, KO %, streaks, club stats and rankings are views (`v_fighter_records` and friends),
  never stored. Decisions are computed from the judges' cards by `finish_by_decision()`.
- Demo rows are marked `is_demo`; `purge_demo_data()` (admin) removes them all.
- `tests/fixtures/db-snapshot.json` proves the database gives the pages exactly what the demo file
  does. After changing the snapshot or the seed: `pnpm db:seed --date 2026-12-03`, reset, then
  `pnpm db:snapshot`.
