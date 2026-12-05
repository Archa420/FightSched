# Cīņu kalendārs — database, login and admin panel (plan)

## Context

Today the public site is read-only demo data. You want a real database, logins for organizers and coaches, and an admin panel in Latvian, so real events, fighters and results can be entered and shown live. This plan covers what is in the repo now, the schema, the auth and approval flows, the admin panel, realtime, the migration and the phases. Work stops after each phase for your review.

### What the repo uses now

- **Framework:** Next.js 16.5 App Router with `cacheComponents: true` and `partialPrefetching`, React 19.3, TypeScript, pnpm. Tests: Vitest (runs in New York time on purpose), Playwright at desktop 1366 and phone 390, and a review config for screenshots. CI in `.github/workflows/ci.yml` runs format, lint, typecheck, unit tests, build and e2e.
- **How pages get data:** every public page and the promo bar call `demo(await getNow())` from `lib/data/index.ts` inside `<Suspense>`. `getNow()` in `lib/data/now.ts` reads `DEMO_NOW`, which pins the clock for tests. Components only receive the `Demo` object as props. Client components get plain props and never import data.
- **Where the demo data lives:** `docs/demo/demo-data.json` holds 16 fighters, 10 clubs and 8 events, two of them tournaments with 59 and 48 bouts. `lib/data/load.ts` is the only reader. It resolves the red and blue corners (fighter, inline entrant or open slot) and moves every date by the number of days since `exportDate`. `build()` in `lib/data/index.ts` computes records, win methods and clubs. Unit tests compare the results with `tests/fixtures/prototype.json`.
- **Supabase:** the CLI (3.5.0) and `supabase/config.jsonc` are in place. There are no migrations, no seed and no `@supabase/*` packages yet. `.env.example` already lists the URL, the publishable key, `SUPABASE_SECRET_KEY` and `REVALIDATE_SECRET`.
- **Verdict:** every public page already reads through one data module, so nothing has to be fixed first. The switch happens inside `lib/data`.
- **Stack:** Supabase is the right fit and the README already names it. I am not pushing back. Two adjustments: live updates use Realtime **Broadcast from database triggers**, not Postgres Changes (see §6). Photos are cropped and resized in the browser before upload, because Supabase's image transformations need the Pro plan.

### Your answers, and how the plan uses them

1. **Demo data is temporary.** It is seeded with `is_demo = true` and the dates moved to the seed day, so the site looks the same as now. You add your own test data next to it. One admin action, "Dzēst demo datus", removes all of it once real data exists. Production may start with it too.
2. **New fighters need approval.** An approved coach adds a fighter, who starts as `pending` and is not public. The **responsible organization**, meaning the organization the fighter's club belongs to (`clubs.organization_id`), accepts or rejects them. If the club has no organization, the admin decides. Fighters an organizer adds are approved straight away, because the organization itself added them.
3. **Judges never log in.** Judges become a list of officials (`officials`): names that are assigned to bouts. Their cards are entered by an **event moderator**, a person working for the organizer. The "Judge" role is therefore replaced by **Moderators**, who are assigned per event by the organizer. The phone judge screen becomes a phone **moderator scoring screen** with one row of big buttons per judge.

---

## 1. Blocking questions

None left. Two assumptions you can overrule during review:

- "Responsible organization" means the club's organization, as described above. One addition: when an organizer accepts an event registration for a fighter who is still pending, that also approves the fighter.
- Moderators are invited by the organizer by email and need no admin approval (§3).

## 2. Schema

All of it is in `supabase/migrations/*.sql`. Helper functions live in the `private` schema, which is not exposed through the API. Every domain table has `id uuid default gen_random_uuid()`, `created_at`, `updated_at` (set by a trigger), `created_by uuid → auth.users` and `is_demo bool default false`. Demo ids such as `ozols` and `bfn14` are kept as `slug` values, so the public URLs do not change.

**Enums:** `sport (mma, boks, kik)`, `event_type (fight_night, tournament)`, `event_status (draft, published, live, finished, cancelled)`, `approval (pending, approved, rejected)`, `app_role (admin, organizer, coach, moderator)`, `corner (red, blue)`, `winner (red, blue, draw, nc)`, `method (KO, SUB, DEC, DQ)`, `stage (R32, R16, QF, SF, F)`, `gender (M, S)`, `stance (ortodoksala, kreisa, abpuseja)`, `bout_status (scheduled, live, finished, cancelled)`, `reg_status (pending, accepted, declined, withdrawn)`.

| Table               | Key columns and constraints                                                                                                                                                                                                                                                                                                                                                                              | Indexes                                                                                                       |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `organizations`     | slug unique, name, kind (federation/promoter), country char(2), logo_path, website, status `approval`                                                                                                                                                                                                                                                                                                    | slug                                                                                                          |
| `clubs`             | slug unique, name, city, country, `organization_id → organizations` (the responsible org, nullable), logo_path, status `approval`                                                                                                                                                                                                                                                                        | organization_id; trigram index on name                                                                        |
| `profiles`          | `id = auth.users.id` PK (cascade delete), full_name, phone, requested_role, requested_club / org (id or new name), note                                                                                                                                                                                                                                                                                  | —                                                                                                             |
| `memberships`       | user_id, role `app_role`, organization_id, club_id, status `approval`, decided_by, decided_at, reason. Check: admin has neither org nor club; organizer and moderator have an org; coach has a club. Unique on (user, role, org, club). Holds several roles per user.                                                                                                                                    | (user_id, status)                                                                                             |
| `invites`           | email (citext), role (moderator or organizer), organization_id, invited_by, expires_at, used_at                                                                                                                                                                                                                                                                                                          | lower(email)                                                                                                  |
| `weight_classes`    | sport, name ("Vieglā"), limit_kg numeric, gender, sort; unique on (sport, name, gender)                                                                                                                                                                                                                                                                                                                  | —                                                                                                             |
| `age_groups`        | sport, organization_id (federation, nullable), code (E/Y/J/C/V), name, name_female (replaces the hard-coded `FEM` map), min_age, max_age                                                                                                                                                                                                                                                                 | —                                                                                                             |
| `divisions`         | sport, organization_id (nullable), age_group_id, gender, weight_label ("60 kg"), limit_kg, sort, active. Unique on (org, sport, age_group, gender, weight_label). This is editable data.                                                                                                                                                                                                                 | (sport, active)                                                                                               |
| `fighters`          | slug unique, full_name, nickname, **birth_date** (not public), gender, country, club_id, sport, weight_class_id, height_cm, reach_cm, stance, coach_name, coach_user_id (nullable), photo_path, prior_w/l/d ≥ 0, prior_ko/sub/dec ≥ 0, check `prior_ko+prior_sub+prior_dec ≤ prior_w`, status `approval`, approved_by, **name_key** (generated: lower(unaccent(full_name)) through an immutable wrapper) | **unique on (name_key, birth_date, club_id)** for the dedupe; trigram index on full_name; (club_id); (status) |
| `venues`            | name, city, address, country, organization_id; unique on (name, city)                                                                                                                                                                                                                                                                                                                                    | —                                                                                                             |
| `events`            | slug unique, name, sport, type, **starts_at timestamptz** (Riga wall time when entered), venue_id, organization_id, tickets_text, tickets_url, image_path, description, status, published_at                                                                                                                                                                                                             | (status, starts_at), (organization_id)                                                                        |
| `event_divisions`   | event_id, division_id, sort; PK on (event, division). Tournaments only.                                                                                                                                                                                                                                                                                                                                  | —                                                                                                             |
| `bouts`             | event_id, position (unique per event, deferrable so reordering works), division_id (required when the event is a tournament, enforced by trigger), stage, bracket_slot, weight_label, rounds 1–12, round_minutes, title, is_main_event, note, schedule_label ("6. cīņa vakarā") or scheduled_at, status, current_round, round_started_at, clock_paused_ms                                                | (event_id, position); **partial unique (event_id) where status='live'**, so only one bout per event is live   |
| `bout_corners`      | PK on (bout_id, corner). Holds **one** of fighter_id, an inline entrant (entrant_name, entrant_country, entrant_age), slot_label (an open slot), or nothing (an empty slot). Check `num_nonnulls(fighter_id, entrant_name, slot_label) ≤ 1`. `source_bout_id` ("winner of bout X") lets the bracket advance automatically.                                                                               | fighter_id                                                                                                    |
| `results`           | PK bout_id, winner, method, detail, round, time text with a check on `^\d{1,2}:\d{2}$`. Trigger: round ≤ bouts.rounds; DEC means round = rounds; nc and draw have no winner.                                                                                                                                                                                                                             | —                                                                                                             |
| `officials`         | full_name, country, organization_id                                                                                                                                                                                                                                                                                                                                                                      | trigram index on name                                                                                         |
| `judge_assignments` | PK on (bout_id, seat 1–3), official_id, unique on (bout, official)                                                                                                                                                                                                                                                                                                                                       | official_id                                                                                                   |
| `scorecards`        | PK on (bout_id, official_id, round), red, blue, entered_by, entered_at                                                                                                                                                                                                                                                                                                                                   | bout_id                                                                                                       |
| `event_staff`       | PK on (event_id, user_id), role (moderator)                                                                                                                                                                                                                                                                                                                                                              | user_id                                                                                                       |
| `registrations`     | event_id, division_id, fighter_id, club_id, registered_by, status, note, decided_by, decided_at; partial unique on (event, fighter) where status is pending or accepted                                                                                                                                                                                                                                  | (event_id, status), (club_id)                                                                                 |
| `audit_log`         | bigserial, at, actor_id, table_name, row_id, action, old jsonb, new jsonb. Written by one generic `SECURITY DEFINER` trigger on every domain table. No client can insert into it.                                                                                                                                                                                                                        | (table_name, row_id, at desc)                                                                                 |

**Scoring rules, in the database** (the client can't get around them):

- `scorecards` check: `greatest(red, blue) = 10 and least(red, blue) between 7 and 10`. That allows 10-9, 10-8, 10-7 and 10-10.
- A trigger rejects a score when the official is not assigned to the bout, when round > bouts.rounds, or when the bout already has a stoppage result and round ≥ the result's round. This matches the demo: a stoppage has no score for the round it ended in.
- Inserting a non-DEC result deletes any scores from the stoppage round onwards, inside the same transaction.
- `finish_by_decision(bout)` RPC: requires full cards from all 3 judges for every round. It computes the totals and the winner (majority of cards: unanimous, split or majority, or a draw) and writes `results` with a generated `detail` such as "Vienbalsīgs lēmums (30-27, 29-28, 29-28)". Nobody types totals or the winner.

**Views** (all `security_invoker = true`, so row level security still applies):

- `v_fighters_public`: approved fighters with **age** instead of birth_date. The anon role has no grant on the `fighters` table itself.
- `v_fighter_records`: priors plus finished results gives w/l/d, KO/SUB/DEC, win_pct and ko_pct (same formulas as `wr` and `koRate`). DQ counts as a win or loss without a method, NC counts as nothing.
- `v_fighter_streaks`: current streak using window functions, same logic as `fighterPage` today.
- `v_club_stats`: sums over members, plus countries, coaches and sports.
- `v_rankings`: per sport and weight, at least 5 bouts, ordered by win % and then wins (same rule as `topFighters`).
- `v_scorecard_totals`: total per judge per bout.
- `v_bout_cards`: per bout, both corners resolved to a name, record and country, for the public site and the admin.

**Row level security.** Helpers in `private`, `STABLE SECURITY DEFINER`, called as `(select private.fn())` so each query evaluates them only once: `is_admin()`, `org_ids(role)`, `club_ids()`, `can_edit_event(event_id)` (admin, or organizer of the event's org), `can_moderate_event(event_id)` (can_edit, or listed in `event_staff`). RLS is on for every table, with no exceptions.

| Table                                 | anon (public)                             | coach                                                                                              | organizer                                                                          | moderator                                                       | admin                            |
| ------------------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------- | -------------------------------- |
| organizations, clubs                  | read approved                             | read; update own club                                                                              | read; update own org                                                               | read                                                            | all                              |
| profiles                              | —                                         | read and update self                                                                               | self, plus names of members of their org                                           | self                                                            | all                              |
| memberships                           | —                                         | read own                                                                                           | read own, plus memberships of their org                                            | read own                                                        | all; **only the admin approves** |
| invites                               | —                                         | —                                                                                                  | create and read for own org                                                        | —                                                               | all                              |
| weight_classes, age_groups, divisions | read                                      | read                                                                                               | read; edit divisions where `organization_id` is their own                          | read                                                            | all                              |
| fighters (table)                      | **none** (only the view)                  | read and insert into own club (always `pending`); update own club's fighters; cannot change status | read all; approve or reject fighters of clubs in their org; insert (auto-approved) | read fighters in their events                                   | all                              |
| venues                                | read                                      | read                                                                                               | insert; edit own                                                                   | read                                                            | all                              |
| events                                | read where status ≠ draft and ≠ cancelled | read the same                                                                                      | full control of own org's events                                                   | read assigned events                                            | all                              |
| bouts, bout_corners, event_divisions  | read when the event is public             | read the same                                                                                      | edit when `can_edit_event`                                                         | update live columns only (status, current_round, clock) via RPC | all                              |
| results                               | read when the event is public             | read                                                                                               | edit when `can_edit_event`                                                         | insert and update when `can_moderate_event`                     | all                              |
| officials, judge_assignments          | read when the event is public             | read                                                                                               | edit own org's                                                                     | read                                                            | all                              |
| scorecards                            | read when the event is public             | read                                                                                               | edit when `can_edit_event`                                                         | insert and update when `can_moderate_event`                     | all                              |
| event_staff                           | —                                         | —                                                                                                  | edit own events                                                                    | read own                                                        | all                              |
| registrations                         | —                                         | create for own club's fighters (pending); read and withdraw own                                    | read own events; accept or decline                                                 | —                                                               | all                              |
| audit_log                             | —                                         | —                                                                                                  | read rows about own org's events                                                   | —                                                               | read all                         |

Multi-row operations go through RPCs that run as the caller, so RLS still applies: `reorder_bouts`, `generate_bracket`, `start_bout`, `start_round`, `end_round`, `submit_round_cards`, `finish_bout`, `finish_by_decision`, `publish_event`, `unpublish_event`, `approve_membership`, `approve_fighter`, `decide_registration`, `restore_from_audit`, `purge_demo_data` (admin only).

**Storage buckets:** `fighter-photos`, `event-images` and `logos`. All are public-read. Writes are allowed under `{club_id}/…` (coaches) or `{org_id}/…` (organizers), checked against `storage.objects` with the same helper functions. Limit 2 MB, image/webp and image/jpeg only.

## 3. Auth and approval flow

- **Packages:** `@supabase/supabase-js` and `@supabase/ssr`. In `lib/supabase/`:
  - `server.ts`: `createServerClient` with `cookies()`, used only in admin pages and Server Actions.
  - `client.ts`: the browser client.
  - `public.ts`: a client with no cookies, for cached public reads.
- **`proxy.ts`** (Next 16's rename of middleware) refreshes the session **only** for `/admin/**` and the auth routes. Public pages stay static and cacheable.
- **Header:** a "Pieslēgties" link in `TopBarView` (desktop) and `MobileTopBarView` (phone), with "Treneriem, organizatoriem un moderatoriem" as the tooltip and subtitle. A small client component, `AuthButton`, reads the session in the browser and shows "Panelis" when the user is signed in. This keeps the header part of the static shell.
- **Routes:**
  - `/pieslegties`: email and password; a "Sūtīt pieslēgšanās saiti" magic link; "Turpināt ar Google" (optional, hidden when the provider is off).
  - `/registreties`
  - `/aizmirsu-paroli`
  - `/jauna-parole`
  - `/auth/callback` (exchanges the OAuth or PKCE code)
  - `/auth/confirm` (`verifyOtp` with `token_hash`, for magic links, recovery and signup)
  - `/izrakstities`
- **Registration** ("Reģistrēties"): name, email, password, role (**Treneris** or **Organizators**), then a club or organization picked with search, or "Mana kluba / organizācijas nav sarakstā" with a name field. This metadata goes to `auth.signUp`. The trigger `handle_new_user` on `auth.users` creates the `profiles` row and a `memberships` row with status `pending`. It creates a club or organization (also `pending`) only if a new name was given. It ignores any `admin` role sent in the metadata.
- **Approval:** the admin sees the request in Pārskats ("Gaida apstiprinājumu") and in Lietotāji, and chooses Apstiprināt or Noraidīt (with a reason) through the `approve_membership` RPC. Approving also approves the new club or organization. Until then, a pending user who logs in sees `/admin/gaida` ("Jūsu pieteikums gaida apstiprinājumu") and nothing else. Optional for later: an email notification on approval (needs SMTP).
- **Moderators:** the organizer opens Iestatījumi → Komanda → "Uzaicināt moderatoru" and enters an email, which creates an `invites` row. That person registers or logs in with the same email, and the trigger turns the invite into an **approved** moderator membership. This needs no secret key and no admin step.
- **First admin:** `supabase/seed.sql`, or the script `pnpm db:make-admin you@example.com` (run locally with the secret key), adds the admin membership.
- **After login:** go to `/admin`, where the menu shows only what the user's approved roles allow (see §4). `app/admin/layout.tsx` checks access on the server with `getClaims()`. RLS is the real guard; the UI checks are for convenience.

## 4. Admin route map (`app/admin/…`, Latvian UI)

| Route                                     | Shows                                                                                                                                                                                                              | Who                                                |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| `/admin` **Pārskats**                     | Today's and upcoming events, live bouts, pending registrations, pending fighters, pending accounts (admin), quick actions "Jaunas sacensības" and "Jauns cīkstonis"                                                | everyone, filtered by role                         |
| `/admin/gaida`                            | Waiting for approval                                                                                                                                                                                               | pending users                                      |
| `/admin/sacensibas`                       | Event list: search, sport/status/date filters, sorting, pagination                                                                                                                                                 | admin, organizer; moderator (assigned events only) |
| `/admin/sacensibas/jaunas`                | Wizard: Pamatinfo → Vieta un laiks → Cīņas vai turnīrs → Publicēt, with a live preview of the public event page                                                                                                    | admin, organizer                                   |
| `/admin/sacensibas/[id]`                  | Tabs: Pamatinfo, Cīņas (card builder) or Turnīrs (divisions, entrants, brackets), Tiesneši (judges per bout), Pieteikumi, Moderatori, Vēsture (audit log with "Atjaunot"). Buttons: Publicēt / Atcelt publicēšanu. | admin, organizer of the event                      |
| `/admin/sacensibas/[id]/tiesraide`        | Live mode: big buttons per bout                                                                                                                                                                                    | admin, organizer, assigned moderator               |
| `/admin/sacensibas/[id]/tiesraide/[bout]` | Phone scoring screen                                                                                                                                                                                               | the same                                           |
| `/admin/cinas`                            | All bouts across events: search, filters by event, sport and status                                                                                                                                                | admin, organizer                                   |
| `/admin/cikstoni` (+ `/jauns`, `/[id]`)   | Fighters: list, form, records (read only, from the view), status                                                                                                                                                   | admin, organizer; coach (own club)                 |
| `/admin/klubi` (+ `/[id]`)                | Clubs and their stats                                                                                                                                                                                              | admin, organizer (clubs in their org)              |
| `/admin/mans-klubs`                       | Coach: edit club, fighters with photos and records                                                                                                                                                                 | coach                                              |
| `/admin/tiesnesi`                         | Officials list and form                                                                                                                                                                                            | admin, organizer                                   |
| `/admin/pieteikumi`                       | Organizer: incoming registrations and new fighters to approve. Coach: own registrations and "Pieteikt cīkstoni".                                                                                                   | organizer, coach, admin                            |
| `/admin/lietotaji`                        | Users, roles, approvals, organizations                                                                                                                                                                             | **admin only**                                     |
| `/admin/iestatijumi`                      | Own profile and password. Organizer: own organization and team (moderators). Admin: divisions, age groups, weight classes, venues, "Dzēst demo datus".                                                             | everyone (sections by role)                        |

Menu: a left sidebar on desktop. On phones, a bottom bar with Pārskats, Sacensības, Cīkstoņi, Pieteikumi and "Vairāk", where Vairāk opens a drawer.

## 5. Components (`components/admin/`)

The brand comes from `styles/tokens.css`. New styles go in `styles/admin.css`; prototype class names stay unchanged.

- **Shell:** `AdminShell`, `SideNav`, `BottomNav`, `MoreDrawer`, `RoleGate`, `UserMenu`, `PageHeader` (title, breadcrumb, primary action), `AuthButton` (public header).
- **Lists:** `DataTable` (with sort), `SearchInput` (debounced, URL state), `FilterBar`, `Pagination`, `EmptyState` (one "Pievienot" button), `StatusBadge`, `RowActions`.
- **Forms:** `Field`, `TextInput`, `NumberInput`, `Select`, `Combobox` (async search for fighters, clubs, venues, officials), `DateTimeInput` (Riga time), `CountryPicker`, `FormActions` (Saglabāt / Atcelt, "Nesaglabātas izmaiņas"), `ConfirmDialog` (before delete), `UndoToast` (soft delete or audit restore), `FieldError` (Latvian messages from shared zod schemas in `lib/admin/schemas.ts`).
- **Photos:** `PhotoUpload` (crop, resize to 800×1000 webp, upload to Storage). It reuses `components/ui/Photo.tsx` for the silhouette fallback.
- **Events:** `EventWizard` and its steps, `EventPreview` (renders the existing `EventHeader`, `BoutRow` and `Bracket` with draft data), `PublishToggle`, `HistoryList`.
- **Fight cards:** `FightCardBuilder` (drag to reorder with dnd-kit, keyboard accessible), `BoutEditor`, `CornerPicker` (fighter, entrant, empty slot), `MainEventToggle`, `TitleField`.
- **Tournaments:** `DivisionPicker`, `EntrantList`, `BracketGenerator` (single elimination, seeding, byes), `BracketEditor` (swap or move entrants).
- **Live:** `LiveBoard`, `BoutControlCard` (Sākt cīņu, Sākt raundu, Beigt raundu, Rezultāts), `ResultSheet` (method, round, time), `ModeratorScoring` (per judge: 10-9 / 9-10 / 10-8 / 8-10 / 10-10, then "Apstiprināt raundu"), `OfflineBanner`.
- **Coaches:** `MyClubForm`, `RegisterFighterDialog`, `RegistrationStatusList`.
- **Overview:** `StatTile`, `PendingList`, `QuickActions`.

## 6. Realtime design for live bouts

- **Write path:** the moderator or organizer UI calls RPCs (`start_bout`, `start_round`, `end_round`, `submit_round_cards`, `finish_bout`, `finish_by_decision`). Each one is a single transaction, so the public never sees half a round.
- **Broadcast:** an `AFTER` trigger on `bouts`, `results` and `scorecards` calls `realtime.send()` on the topic `event:{slug}`, only while the event is public. The payload is small: bout id, status, round, round_started_at, cards per judge so far, and the result. Public clients subscribe without auth. This avoids the per-subscriber RLS checks of Postgres Changes, which slow down with many viewers.
- **Clients:** a `useLiveEvent(slug, initial)` hook in `lib/client/live.ts` merges the updates into the props of `LiveStrip`, `BoutRow`, `BoutDialog` and the bracket. The clock is computed in the browser from `round_started_at` and `clock_paused_ms`, so no message is sent per second. When the connection comes back, the hook refetches `/api/live/[slug]`, a route handler that returns the current state.
- **Cache:** when a bout finishes, the RPC caller (a Server Action) calls `updateTag('event:{slug}')` and `updateTag('snapshot')`, so the next request for the server-rendered page gets the result. A Supabase database webhook to `/api/revalidate`, secured with `REVALIDATE_SECRET`, covers changes made outside the app.
- **Moderator screen when the network drops:** confirmed rounds are queued in `localStorage` and sent again in order. The primary key `(bout, official, round)` with an upsert makes resending safe. A banner shows "Nav savienojuma — 2 raundi gaida nosūtīšanu".

## 7. Migration from the demo data

1. **`scripts/seed-from-demo.mjs`** reads `docs/demo/demo-data.json` and writes `supabase/seed.sql`:
   - Stable UUIDs (v5 from the demo ids), with slug = demo id.
   - `is_demo = true` on every row.
   - Dates moved to `--date` (default: today in Riga). CI uses `--date 2026-12-03`, so the fixtures still match `DEMO_NOW`.
   - Organizations come from `event.org`, venues from venue and city, officials from the judge names, divisions and age groups from `divisions[]`.
   - Gender is taken from the division or the weight text ("sievietes"), otherwise M.
   - `birth_date` is `exportDate − age` (demo only).
   - The live bout's state (round 2, 1:37, cards) is seeded as status `live` with `round_started_at = now − 97 s` at seed time.
2. **`lib/data/source.ts`** has `getSnapshot()`, which returns the same `Loaded` shape as `load()`:
   - With `DATA_SOURCE=file`, it uses the JSON as now (unit tests and fallback).
   - With `DATA_SOURCE=db`, it reads from Supabase through the cookie-less client, inside `'use cache'` with `cacheTag('snapshot')`. A mapper (`lib/data/from-db.ts`) turns rows into the `RawFighter` and `RawEvent` shapes.
   - `getNow()` stays outside the cache.
   - `demo(now)` becomes `data(snapshot, now)`. Pages change by one line each, and no component changes.
   - Before writing this, I'll read the Next 16 docs in `node_modules/next/dist/docs` for `'use cache'`, `cacheTag` and `updateTag`, as `AGENTS.md` asks.
3. **Parity tests:**
   - `load(file)` deep-equals `fromDb(rows)` on a database seeded at 2026-12-03.
   - `v_fighter_records` and `v_club_stats` equal the adapter's `rec` and `wm` for every fighter and club.
   - Only after both pass does `DATA_SOURCE=db` become the default.
4. **Rollback:** set `DATA_SOURCE=file`. No public URL changes, because slugs are kept.
5. **Later:** "Dzēst demo datus" (`purge_demo_data()`) deletes `is_demo` rows, with cascades, and writes the deletion to the audit log.

## 8. Phases (each one ends with a stop for your review)

- **(a) Database, seed, public site reading from it.** Migrations for every table, enum, view, RLS policy, trigger and storage bucket. The seed script. `lib/supabase/public.ts`, `source.ts`, the mapper and cache tags. Parity, RLS and scoring tests. CI gets `supabase start`, `db reset` and `test db`. _Review:_ the public site matches the screenshots in `docs/design-review` with `DATA_SOURCE=db`.
- **(b) Login and roles.** `@supabase/ssr`, `proxy.ts`, the "Pieslēgties" button, the auth pages, registration, the pending page, the admin shell with role-filtered menus, Lietotāji (approvals), invites and the first-admin script.
- **(c) Admin for events, fighters and clubs.** List and form primitives; Pārskats; Sacensības (wizard, preview, publish, history and undo); fight card builder; tournament divisions, entrants and bracket generator; Cīkstoņi with photo upload and fighter approvals; Klubi; Tiesneši; Iestatījumi (divisions, venues, purge demo data).
- **(d) Coach area and registrations.** Mans klubs, adding fighters (pending, then approved by the organization), Pieteikumi for both sides, and coaches seeing their fighters' upcoming bouts on Pārskats.
- **(e) Live results and moderator scoring.** Moderator invites per event, the live board, the phone scoring screen, the decision RPC, Broadcast triggers, `useLiveEvent` on the public pages, and the offline queue.

## 9. Tests, environment variables, risks

**Tests**

- **pgTAP** (`supabase/tests/*.sql`, run with `supabase test db`): for each role (anon, pending coach, coach A or B, organizer of org X or Y, moderator, admin), select, insert, update and delete on every table, with expected allow or deny. This covers cross-club and cross-org isolation, birth_date never reaching anon, and that pending fighters and draft events stay hidden. Users are faked with `set local role authenticated` and `request.jwt.claims`.
- **Scoring (pgTAP):**
  - Accepted: 10-9, 10-8, 10-10.
  - Rejected: 9-9, 11-9, a score for round 4 of 3, a score from an unassigned judge, a score after a stoppage.
  - The decision function gives the right result for unanimous, split, majority and draw.
- **Vitest:** the DB→`Loaded` mapper, Latvian zod messages, the bracket generator (byes, seeding) and the offline queue. All existing fixture tests stay green.
- **Playwright** against a local Supabase with seeded users:
  - Public pages are unchanged (existing specs, now on the database).
  - Sign up, admin approves, the user logs in and sees the right menu.
  - The organizer creates an event with the wizard and publishes it, and it appears on `/sacensibas`.
  - Reorder bouts in the fight card.
  - A coach adds a fighter, the organization approves, the coach registers the fighter, and the organizer accepts.
  - At 390 px the moderator scores 3 rounds, the result is computed, and a second browser on the public page updates without a reload.

**Environment variables**

- Required for the app: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL` (for auth redirects), `DATA_SOURCE` (`db` or `file`).
- Server only:
  - `SUPABASE_SECRET_KEY`: seed and admin scripts and the revalidate webhook only.
  - `REVALIDATE_SECRET`
- `DEMO_NOW`: tests only.
- Set in the Supabase dashboard:
  - Site URL and redirect URLs.
  - Custom SMTP: needed before launch, because the default limit is 2 emails per hour.
  - Google OAuth client id and secret (optional; locally `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` and `_SECRET`).
  - The database webhook to `/api/revalidate`.
- Locally: `ADMIN_EMAIL` for `db:make-admin`.

**Risks**

- **Cache Components with auth:** reading cookies makes a route dynamic. Keep the public pages free of cookies (the cookie-less client plus the client-side `AuthButton`) and run the proxy only on `/admin`.
- **Personal data of minors** (Juniori, Kadeti): birth_date is never public (view only). Photo upload needs a consent checkbox. Rejected fighters' data gets deleted. A privacy notice is needed under GDPR.
- **RLS performance and mistakes:** use the `(select fn())` pattern, index every foreign key used in policies, and treat the pgTAP matrix as a CI gate.
- **Poor venue Wi-Fi during live scoring:** the offline queue and idempotent upserts. Two moderators on one bout are handled by the primary key upsert, where the last write wins and is shown in the audit log.
- **Next 16 API differences:** read `node_modules/next/dist/docs` before each phase.
- **Snapshot size:** loading everything in one query is fine at the current size, but it needs per-page queries once there are hundreds of events.
- **Email deliverability and spam:** custom SMTP, plus a captcha (Turnstile) on sign-up if spam appears.
- **Brackets:** only single elimination is planned. Repechage or round robin would be extra work.

## Critical files

- Change: `lib/data/index.ts` (`demo` → `data(snapshot, now)`), `lib/data/load.ts` (kept as the file source), the `app/(public)/**/page.tsx` files and `components/shell/Promo.tsx` (one line each), `components/shell/Shell.tsx` (the Pieslēgties button), `.env.example`, `.github/workflows/ci.yml`, `package.json`.
- New: `supabase/migrations/*`, `supabase/seed.sql`, `supabase/tests/*`, `scripts/seed-from-demo.mjs`, `lib/supabase/*`, `lib/data/source.ts`, `lib/data/from-db.ts`, `lib/client/live.ts`, `proxy.ts`, `app/(auth)/**`, `app/admin/**`, `components/admin/**`, `styles/admin.css`.
- Reuse: `components/ui/Photo.tsx` (silhouette), `components/events/Event.tsx` (preview), `lib/domain/lv.ts` (Riga time), `lib/data/labels.ts`, `slug()` in `lib/data/index.ts`.

## Verification (per phase)

`pnpm exec supabase start && pnpm exec supabase db reset && pnpm exec supabase test db && pnpm test && pnpm build && pnpm e2e`, plus `pnpm review` screenshots compared with `docs/design-review/*/after`.
