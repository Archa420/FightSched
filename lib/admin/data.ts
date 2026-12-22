import "server-only";
import type { Approval, Session } from "./session";
import { supabaseServer } from "@/lib/supabase/server";
import type { FighterLevel, RegStatus } from "@/lib/data/labels";
import type { Country, Gender, Sport } from "@/lib/demo/types";

/*
 * The panel's reads. All of them run as the signed-in user, so row level security decides what
 * comes back: a coach gets their own fighters, a federation its own events and registrations.
 */

export type WeightClass = {
  id: string;
  sport: Sport;
  name: string;
  limit_kg: number | null;
  gender: Gender | null;
  sort: number;
};
export type ClubOption = { id: string; name: string; status: Approval };
export type AgeGroup = {
  id: string;
  organization_id: string | null;
  sport: Sport;
  name: string;
  min_age: number | null;
  max_age: number | null;
};

export type MyFighter = {
  id: string;
  slug: string;
  full_name: string;
  first_name: string | null;
  last_name: string | null;
  gender: Gender;
  country: Country;
  sport: Sport;
  level: FighterLevel;
  weight_kg: number | null;
  status: Approval;
  club_id: string;
  club: { name: string; status: Approval } | null;
  classes: { weight_class_id: string }[];
  birth_date: string | null;
  record: { wins: number; losses: number; draws: number } | null;
};

export type OpenEvent = {
  id: string;
  slug: string;
  name: string;
  sport: Sport;
  type: "fight_night" | "tournament";
  starts_at: string;
  org: { name: string } | null;
  age_group: { name: string; min_age: number | null; max_age: number | null } | null;
  allowed: { weight_class_id: string }[];
  bouts: {
    id: string;
    position: number;
    weight_label: string;
    corners: { corner: "red" | "blue"; label: string; open: boolean }[];
  }[];
};

export type Registration = {
  id: string;
  status: RegStatus;
  created_at: string;
  decided_at: string | null;
  reason: string | null;
  note: string | null;
  warnings: string[];
  corner: "red" | "blue" | null;
  coach_user_id: string | null;
  event: { id: string; slug: string; name: string; starts_at: string; status: string } | null;
  weight_class: { id: string; name: string } | null;
  bout: { position: number; weight_label: string } | null;
  fighter: {
    id: string;
    slug: string;
    full_name: string;
    weight_kg: number | null;
    gender: Gender;
    country: Country;
    status: Approval;
    club: { name: string } | null;
  } | null;
};

const REG_SELECT = `id, status, created_at, decided_at, reason, note, warnings, corner, coach_user_id,
  event:events(id, slug, name, starts_at, status),
  weight_class:weight_classes(id, name),
  bout:bouts(position, weight_label),
  fighter:fighters(id, slug, full_name, weight_kg, gender, country, status, club:clubs(name))`;

/** Birth dates the user may see, by fighter id. Age is computed from them, never stored. */
export async function birthDates(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const sb = await supabaseServer();
  const { data } = await sb.rpc("fighter_birth_dates", { ids });
  return new Map(
    ((data ?? []) as { id: string; birth_date: string }[]).map((r) => [r.id, r.birth_date]),
  );
}

export async function weightClasses(): Promise<WeightClass[]> {
  const sb = await supabaseServer();
  const { data } = await sb
    .from("weight_classes")
    .select("id, sport, name, limit_kg, gender, sort")
    .order("sport")
    .order("sort");
  return (data ?? []) as WeightClass[];
}

export async function ageGroups(): Promise<AgeGroup[]> {
  const sb = await supabaseServer();
  const { data } = await sb
    .from("age_groups")
    .select("id, organization_id, sport, name, min_age, max_age")
    .order("sport")
    .order("sort");
  return (data ?? []) as AgeGroup[];
}

/** Clubs a coach can pick: approved ones, plus the ones they added that still wait. */
export async function clubOptions(): Promise<ClubOption[]> {
  const sb = await supabaseServer();
  const { data } = await sb
    .from("clubs")
    .select("id, name, status")
    .neq("status", "rejected")
    .order("name");
  return (data ?? []) as ClubOption[];
}

/* ---------- coach ---------- */

export async function myFighters(s: Session, id?: string): Promise<MyFighter[]> {
  const sb = await supabaseServer();
  let q = sb
    .from("fighters")
    .select(
      `id, slug, full_name, first_name, last_name, gender, country, sport, level, weight_kg, status,
       club_id, club:clubs(name, status), classes:fighter_weight_classes(weight_class_id)`,
    )
    .eq("coach_user_id", s.userId)
    .order("full_name");
  if (id) q = q.eq("id", id);
  const { data } = await q;
  const rows = (data ?? []) as unknown as Omit<MyFighter, "birth_date" | "record">[];
  const ids = rows.map((f) => f.id);
  const [births, { data: recs }] = await Promise.all([
    birthDates(ids),
    ids.length
      ? sb.from("v_fighter_records").select("fighter_id, wins, losses, draws").in("fighter_id", ids)
      : Promise.resolve({ data: [] }),
  ]);
  const recBy = new Map(
    ((recs ?? []) as { fighter_id: string; wins: number; losses: number; draws: number }[]).map(
      (r) => [r.fighter_id, r],
    ),
  );
  return rows.map((f) => ({
    ...f,
    birth_date: births.get(f.id) ?? null,
    record: recBy.get(f.id) ?? null,
  }));
}

/** A fighter's bouts in this database, newest first (only public fighters have any). */
export async function fighterHistory(fighterId: string) {
  const sb = await supabaseServer();
  const { data } = await sb
    .from("v_fighter_bouts")
    .select("bout_id, outcome, method, starts_at, event_id")
    .eq("fighter_id", fighterId)
    .order("starts_at", { ascending: false });
  const rows = (data ?? []) as {
    bout_id: string;
    outcome: "U" | "Z" | "N" | null;
    method: string | null;
    starts_at: string;
    event_id: string;
  }[];
  // Views carry no foreign keys for embedding, so the event names come separately.
  const { data: evs } = rows.length
    ? await sb
        .from("events")
        .select("id, name, slug")
        .in(
          "id",
          rows.map((r) => r.event_id),
        )
    : { data: [] };
  const byId = new Map(
    ((evs ?? []) as { id: string; name: string; slug: string }[]).map((e) => [e.id, e]),
  );
  return rows.map((r) => ({ ...r, event: byId.get(r.event_id) ?? null }));
}

export async function myRegistrations(s: Session): Promise<Registration[]> {
  const sb = await supabaseServer();
  const { data } = await sb
    .from("registrations")
    .select(REG_SELECT)
    .eq("coach_user_id", s.userId)
    .order("created_at", { ascending: false });
  return (data ?? []) as unknown as Registration[];
}

/** Events still taking registrations, with their bouts and which corners are open. */
export async function openEvents(): Promise<OpenEvent[]> {
  const sb = await supabaseServer();
  const { data } = await sb
    .from("events")
    .select(
      `id, slug, name, sport, type, starts_at, org:organizations(name),
       age_group:age_groups(name, min_age, max_age), allowed:event_weight_classes(weight_class_id)`,
    )
    .eq("status", "published")
    .gt("starts_at", new Date().toISOString())
    .order("starts_at");
  const events = (data ?? []) as unknown as Omit<OpenEvent, "bouts">[];
  if (events.length === 0) return [];

  const { data: bouts } = await sb
    .from("bouts")
    .select("id, event_id, position, weight_label")
    .in(
      "event_id",
      events.map((e) => e.id),
    )
    .eq("status", "scheduled")
    .order("position");
  const boutRows = (bouts ?? []) as {
    id: string;
    event_id: string;
    position: number;
    weight_label: string;
  }[];
  const { data: corners } = boutRows.length
    ? await sb
        .from("v_bout_corners")
        .select("bout_id, corner, kind, name, source_bout_id")
        .in(
          "bout_id",
          boutRows.map((b) => b.id),
        )
    : { data: [] };
  const cornerRows = (corners ?? []) as {
    bout_id: string;
    corner: "red" | "blue";
    kind: "fighter" | "entrant" | "slot" | "empty";
    name: string | null;
    source_bout_id: string | null;
  }[];

  return events.map((e) => ({
    ...e,
    bouts: boutRows
      .filter((b) => b.event_id === e.id)
      .map((b) => ({
        id: b.id,
        position: b.position,
        weight_label: b.weight_label,
        corners: (["red", "blue"] as const).map((corner) => {
          const c = cornerRows.find((x) => x.bout_id === b.id && x.corner === corner);
          const open = !c || ((c.kind === "empty" || c.kind === "slot") && !c.source_bout_id);
          return { corner, open, label: c?.name ?? "brīvs" };
        }),
      })),
  }));
}

/* ---------- federation ---------- */

export type PendingCoach = {
  id: string;
  user_id: string;
  created_at: string;
  org: { name: string } | null;
  name: string;
};
export type PendingClub = {
  id: string;
  name: string;
  created_at: string;
  org: { name: string } | null;
};

export async function pendingCoaches(s: Session): Promise<PendingCoach[]> {
  const sb = await supabaseServer();
  let q = sb
    .from("memberships")
    .select("id, user_id, created_at, org:organizations(name)")
    .eq("role", "coach")
    .eq("status", "pending")
    .order("created_at");
  if (!s.isAdmin) q = q.in("organization_id", s.fedIds);
  const { data } = await q;
  const rows = (data ?? []) as unknown as Omit<PendingCoach, "name">[];
  const names = await profileNames(rows.map((r) => r.user_id));
  return rows.map((r) => ({ ...r, name: names.get(r.user_id) || "Bez vārda" }));
}

export async function pendingClubs(s: Session): Promise<PendingClub[]> {
  const sb = await supabaseServer();
  let q = sb
    .from("clubs")
    .select("id, name, created_at, org:organizations(name)")
    .eq("status", "pending")
    .order("created_at");
  if (!s.isAdmin) q = q.in("organization_id", s.fedIds);
  const { data } = await q;
  return (data ?? []) as unknown as PendingClub[];
}

export async function profileNames(ids: string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids.filter(Boolean))];
  if (unique.length === 0) return new Map();
  const sb = await supabaseServer();
  const { data } = await sb.from("profiles").select("id, full_name").in("id", unique);
  return new Map(
    ((data ?? []) as { id: string; full_name: string }[]).map((p) => [p.id, p.full_name]),
  );
}

export type FedEvent = {
  id: string;
  slug: string;
  name: string;
  sport: Sport;
  type: "fight_night" | "tournament";
  status: "draft" | "published" | "live" | "finished" | "cancelled";
  starts_at: string;
  organization_id: string;
  age_group_id: string | null;
  tickets_text: string | null;
  venue: { name: string; city: string } | null;
  org: { name: string } | null;
  allowed: { weight_class_id: string }[];
};

/** Events the user edits: their federations' (the admin: all). */
export async function fedEvents(s: Session, id?: string): Promise<FedEvent[]> {
  const sb = await supabaseServer();
  let q = sb
    .from("events")
    .select(
      `id, slug, name, sport, type, status, starts_at, organization_id, age_group_id, tickets_text,
       venue:venues(name, city), org:organizations(name), allowed:event_weight_classes(weight_class_id)`,
    )
    .order("starts_at", { ascending: false });
  if (!s.isAdmin) q = q.in("organization_id", s.fedIds);
  if (id) q = q.eq("id", id);
  const { data } = await q;
  return (data ?? []) as unknown as FedEvent[];
}

/** Registrations of the user's events, with the coach's name and each fighter's birth date. */
export async function fedRegistrations(
  s: Session,
  filter: { status?: RegStatus; eventId?: string; weightClassId?: string },
) {
  const sb = await supabaseServer();
  let q = sb.from("registrations").select(REG_SELECT).order("created_at");
  if (filter.status) q = q.eq("status", filter.status);
  if (filter.eventId) q = q.eq("event_id", filter.eventId);
  if (filter.weightClassId) q = q.eq("weight_class_id", filter.weightClassId);
  if (!s.isAdmin) {
    const events = await fedEvents(s);
    q = q.in(
      "event_id",
      events.map((e) => e.id),
    );
  }
  const { data } = await q;
  const regs = (data ?? []) as unknown as Registration[];
  const [births, coaches] = await Promise.all([
    birthDates(regs.flatMap((r) => (r.fighter ? [r.fighter.id] : []))),
    profileNames(regs.map((r) => r.coach_user_id ?? "")),
  ]);
  return regs.map((r) => ({
    ...r,
    birth_date: r.fighter ? (births.get(r.fighter.id) ?? null) : null,
    coach: r.coach_user_id ? (coaches.get(r.coach_user_id) ?? "") : "",
  }));
}
export type FedRegistration = Awaited<ReturnType<typeof fedRegistrations>>[number];

export async function venues() {
  const sb = await supabaseServer();
  const { data } = await sb.from("venues").select("id, name, city").order("name");
  return (data ?? []) as { id: string; name: string; city: string }[];
}

/* ---------- admin ---------- */

export async function federations() {
  const sb = await supabaseServer();
  const [{ data: orgs }, { data: admins }, { data: invites }] = await Promise.all([
    sb
      .from("organizations")
      .select("id, name, country, status")
      .eq("kind", "federation")
      .order("name"),
    sb
      .from("memberships")
      .select("user_id, organization_id")
      .eq("role", "organizer")
      .eq("status", "approved"),
    sb
      .from("invites")
      .select("id, email, organization_id, expires_at")
      .eq("role", "organizer")
      .is("used_at", null)
      .order("created_at"),
  ]);
  const adminRows = (admins ?? []) as { user_id: string; organization_id: string }[];
  const names = await profileNames(adminRows.map((a) => a.user_id));
  return ((orgs ?? []) as { id: string; name: string; country: string; status: Approval }[]).map(
    (o) => ({
      ...o,
      admins: adminRows
        .filter((a) => a.organization_id === o.id)
        .map((a) => names.get(a.user_id) || "Bez vārda"),
      invites: (
        (invites ?? []) as {
          id: string;
          email: string;
          organization_id: string;
          expires_at: string;
        }[]
      ).filter((i) => i.organization_id === o.id),
    }),
  );
}

/* ---------- card builder and live ---------- */

export type AdminCorner = {
  corner: "red" | "blue";
  fighter_id: string | null;
  entrant_name: string | null;
  entrant_country: string | null;
  slot_label: string | null;
  fighter: { full_name: string; slug: string; country: Country } | null;
};
export type AdminBout = {
  id: string;
  position: number;
  weight_class_id: string | null;
  weight_label: string;
  rounds: number;
  round_minutes: number;
  title: string | null;
  is_main_event: boolean;
  note: string | null;
  status: "scheduled" | "live" | "finished" | "cancelled";
  current_round: number | null;
  round_started_at: string | null;
  clock_paused_ms: number;
  stage: string | null;
  corners: AdminCorner[];
  judges: { seat: number; official: { id: string; full_name: string } | null }[];
  result: {
    winner: "red" | "blue" | "draw" | "nc";
    method: string | null;
    detail: string;
    round: number;
    time: string;
  } | null;
  cards: { official_id: string; round: number; red: number; blue: number }[];
  /** Accepted registrations tied to this bout, by corner. */
  regs: { corner: "red" | "blue" | null; status: RegStatus }[];
};

/** An event's bouts in order, with corners, judges, result and cards. Staff see drafts too. */
export async function eventBouts(eventId: string): Promise<AdminBout[]> {
  const sb = await supabaseServer();
  const { data, error } = await sb
    .from("bouts")
    .select(
      `id, position, weight_class_id, weight_label, rounds, round_minutes, title, is_main_event, note,
       status, current_round, round_started_at, clock_paused_ms, stage,
       corners:bout_corners!bout_corners_bout_id_fkey(corner, fighter_id, entrant_name, entrant_country, slot_label,
         fighter:fighters(full_name, slug, country)),
       judges:judge_assignments(seat, official:officials(id, full_name)),
       result:results(winner, method, detail, round, time),
       cards:scorecards(official_id, round, red, blue),
       regs:registrations(corner, status)`,
    )
    .eq("event_id", eventId)
    .order("position");
  // An embedding mistake comes back as an error, not as rows: say so instead of an empty card.
  if (error) throw new Error(`eventBouts: ${error.message}`);
  return ((data ?? []) as unknown as AdminBout[]).map((b) => ({
    ...b,
    round_minutes: Number(b.round_minutes),
    // A one-to-one embed comes back as an object or an array, depending on the client version.
    result: Array.isArray(b.result) ? (b.result[0] ?? null) : b.result,
    judges: [...b.judges].sort((x, y) => x.seat - y.seat),
    regs: b.regs.filter((r) => r.status === "accepted"),
  }));
}

export type Candidate = {
  id: string;
  name: string;
  country: Country;
  club: string | null;
  participant: boolean;
};

/** Fighters for a corner: the event's accepted participants first, then every public fighter. */
export async function cornerCandidates(eventId: string, sport: Sport): Promise<Candidate[]> {
  const sb = await supabaseServer();
  const [{ data: fighters }, { data: regs }] = await Promise.all([
    sb
      .from("fighters")
      .select("id, full_name, country, club:clubs(name)")
      .eq("status", "approved")
      .eq("sport", sport)
      .order("full_name")
      .limit(1000),
    sb.from("registrations").select("fighter_id").eq("event_id", eventId).eq("status", "accepted"),
  ]);
  const inEvent = new Set((regs ?? []).map((r) => r.fighter_id as string));
  const list = (
    (fighters ?? []) as unknown as {
      id: string;
      full_name: string;
      country: Country;
      club: { name: string } | null;
    }[]
  ).map((f) => ({
    id: f.id,
    name: f.full_name,
    country: f.country,
    club: f.club?.name ?? null,
    participant: inEvent.has(f.id),
  }));
  return [...list.filter((c) => c.participant), ...list.filter((c) => !c.participant)];
}

/** Judges the federation can pick: its own and the shared list. */
export async function officialsFor(orgId: string) {
  const sb = await supabaseServer();
  const { data } = await sb
    .from("officials")
    .select("id, full_name")
    .or(`organization_id.eq.${orgId},organization_id.is.null`)
    .order("full_name");
  return (data ?? []) as { id: string; full_name: string }[];
}

export type LiveEvent = {
  id: string;
  slug: string;
  name: string;
  status: string;
  starts_at: string;
};

/** Events the user may run live: their federations' (the admin: all), or the ones they moderate. */
export async function liveEvents(s: Session): Promise<LiveEvent[]> {
  const sb = await supabaseServer();
  let q = sb
    .from("events")
    .select("id, slug, name, status, starts_at")
    .in("status", ["published", "live"])
    .order("starts_at");
  if (!s.isAdmin) {
    const orgs = s.fedIds.length ? `organization_id.in.(${s.fedIds.join(",")})` : "";
    const mods = s.modEventIds.length ? `id.in.(${s.modEventIds.join(",")})` : "";
    const or = [orgs, mods].filter(Boolean).join(",");
    if (!or) return [];
    q = q.or(or);
  }
  const { data } = await q;
  return (data ?? []) as LiveEvent[];
}

/** One event, for the live pages (RLS: staff of the event, or public). */
export async function liveEvent(id: string): Promise<LiveEvent | null> {
  const sb = await supabaseServer();
  const { data } = await sb
    .from("events")
    .select("id, slug, name, status, starts_at")
    .eq("id", id)
    .maybeSingle();
  return (data as LiveEvent | null) ?? null;
}

export type EventModerator = {
  user_id: string | null;
  email: string;
  name: string | null;
  pending: boolean;
};

export async function eventModerators(eventId: string): Promise<EventModerator[]> {
  const sb = await supabaseServer();
  const { data } = await sb.rpc("event_moderators", { p_event: eventId });
  return (data ?? []) as EventModerator[];
}
