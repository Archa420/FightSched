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

## Login, coaches and federations

Coaches sign up at `/registreties`, pick their federation and wait for it to approve them. They
add their own fighters (`/admin/cikstoni`) and register them for events or for one corner of a
bout (`/admin/pieteikumi`). The event's federation accepts or declines (`/admin`, "Gaida
apstiprinājumu"); declining needs a reason the coach sees. Accepted fighters become public and
show under "Dalībnieki" on the event page, or in their bout's corner.

- Roles: super-admin (`admin`), federation admin (`organizer` of an organization of kind
  `federation`), coach (`coach`, belongs to a federation). Row level security enforces them; the
  panel only hides what a role can't use.
- Federation admins are never self-registered: the super-admin creates the federation at
  `/admin/federacijas` and invites the admin's email. The invite becomes the role once that email
  is confirmed, so **email confirmation must be on in production** (Auth → Email).
- Age is never stored. `ageOn` / `sportAge` in `lib/domain/lv.ts` and `private.age_on` /
  `private.sport_age` in SQL compute it, tested on the same cases. Age groups use the sport age:
  the event's year minus the birth year.

```sh
pnpm exec supabase db reset     # migrations + demo data
pnpm db:demo-users              # admin@, federacija@, treneris@, jauns@demo.lv — password demo-parole
pnpm db:make-admin you@example.com   # make your own (signed-up) account the super-admin
```

Both scripts use `SUPABASE_SECRET_KEY` from `.env.local` and are for your machine only.
