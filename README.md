# Cīņu kalendārs

MMA, boxing and kickboxing events in Latvia and the Baltics. Latvian UI: white pages with ink
bands, gold as the only accent, one typeface (Chakra Petch).

- Design source of truth: [`docs/design-v2/skice.html`](docs/design-v2/skice.html), the approved
  home page sketch; open it in a browser at 1366 and 390 px. The task behind it is
  [`docs/design-v2/prompt.md`](docs/design-v2/prompt.md). The older prototype
  ([`docs/prototype/cinu-kalendars.html`](docs/prototype/cinu-kalendars.html)) still defines the
  data, the lists and the other pages' layout, not their look.
- Stack: Next.js 16 (App Router, Cache Components) · Supabase (Postgres, Auth, RLS, Storage, Realtime) · Vercel.
- Styles: colours and sizes live in `styles/tokens.css` (the panel's `styles/admin.css` uses the
  same names). Gold is a fill or a bar with ink text; gold text only on ink.
- Sports: `lib/sports.ts` describes each sport's name, colours and photo (path, crop for desktop and
  phone, author). To change a photo, put a new file in `public/img/sports/` and edit one entry.
  The photos are CC BY 2.0 ([sources](docs/design-v2/foto-avoti.md)); the footer credits them.
  They stand for the sport only: never on a fighter's profile, a bout page or by a fighter's name.

## Develop

```sh
pnpm install
cp .env.example .env.local
pnpm dev            # http://localhost:3000
pnpm test           # Vitest (runs in a non-Riga time zone on purpose)
pnpm build && pnpm e2e   # Playwright, desktop 1366 px + phone 390 px
STEP=v2 pnpm review      # screenshots: docs/design-review/step-v2/{before,after}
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
pnpm db:demo-users              # admin@, federacija@, treneris@, jauns@demo.lv — password: see below
pnpm db:make-admin you@example.com   # make your own (signed-up) account the super-admin
```

Both scripts use `SUPABASE_SECRET_KEY` from `.env.local` and are for your machine only.
The demo password is `DEMO_PASSWORD` from `.env.local`. Left empty it is `demo-parole`, which the
script accepts only for a local database (`127.0.0.1` / `localhost`): this repository is public.

### Card builder and live scoring

- `/admin/sacensibas/[id]`: Pamatinfo, **Cīņas** (fight nights: corners, judges, order),
  Dalībnieki, **Moderatori**. `save_bout` saves a bout with its corners and judges at once; a
  bout that is live or over can't be changed.
- Judges never log in. The federation invites a **moderator** per event by email; the moderator
  sees only `/admin/tiesraide` for their own events and enters each judge's card on a phone
  (`/admin/sacensibas/[id]/tiesraide/[bout]`). Cards waiting for a connection stay on the phone
  and are sent in order; the server replaces a round sent twice.
- Totals, the winner on points, records and ages are always computed. A decision only comes from
  `finish_by_decision()`; a stoppage removes the cards from that round on.
- Public pages follow a live event without a reload: database triggers send a signal (no scores)
  on the private Realtime topic `event:<slug>`, which anyone may listen to and nobody may send
  to; the page then reads `/api/live/<slug>` and refreshes. Without Realtime it checks every 15 s
  while a bout is live.

### Bez Docker: mākoņa projekts

For a **test** project with fictional data only.

1. Create a free project at <https://supabase.com/dashboard> (region in Europe) and keep its
   database password in a password manager.
2. `pnpm exec supabase login` in your own terminal.
3. Fill `.env.local` from Settings → API Keys and the project URL (Connect): see `.env.example`.
   Set `DATA_SOURCE=db` and a `DEMO_PASSWORD` of at least 12 characters.
4. Link and load:
   ```sh
   pnpm exec supabase link --project-ref <ref>        # the <ref> in https://<ref>.supabase.co
   node scripts/seed-from-demo.mjs                    # demo data dated today
   pnpm exec supabase db push --include-seed --dry-run   # check: this project, every migration
   pnpm exec supabase db push --include-seed --yes
   git restore supabase/seed.sql                      # CI uses the fixed date: don't commit it
   pnpm db:demo-users
   ```
   Later migrations: `db push --dry-run`, then `db push --yes`, without `--include-seed`.
   Never `db reset --remote` on a project you want to keep: it deletes everything, accounts too.
5. Restart `pnpm dev`.

Supabase's built-in email only reaches your organization's team addresses, about 2 emails an
hour: test with the demo accounts. Keep email confirmation on (invites rely on it) and connect
your own SMTP before a real launch.
