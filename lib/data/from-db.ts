/**
 * Turns the database's public_snapshot() (supabase/migrations/*_public_snapshot.sql) into the same
 * shapes load() makes from the demo file, so the adapter in ./index.ts and every page work unchanged.
 * Nothing is derived here: records and stats are built in ./index.ts (and the views in the database).
 */
import type {
  Corner,
  Country,
  Gender,
  Method,
  RawBout,
  RawFighter,
  Rec,
  Sport,
  Stage,
} from "@/lib/demo/types";
import type { Loaded } from "./load";

/* ---------- the snapshot's shapes ---------- */

type DbCorner = {
  kind: "fighter" | "entrant" | "slot" | "empty";
  name: string | null;
  country: Country | null;
  entrant_age: number | null;
  fighter_slug: string | null;
};

type DbBout = {
  position: number;
  division: string | null;
  stage: Stage | null;
  weight: string;
  rounds: number;
  minutes: number;
  title: string | null;
  note: string | null;
  schedule: string | null;
  status: "scheduled" | "live" | "finished" | "cancelled";
  round: number | null;
  clockMs: number;
  roundStartedAt: string | null;
  red: DbCorner | null;
  blue: DbCorner | null;
  judges: { name: string; rounds: [number, number][] }[];
  result: {
    winner: "red" | "blue" | "draw" | "nc";
    method: Method | "DQ" | null;
    detail: string;
    round: number;
    time: string;
  } | null;
};

export type DbSnapshot = {
  fighters: {
    slug: string;
    name: string;
    nickname: string | null;
    age: number;
    sport: Sport;
    weight: string;
    clubSlug: string;
    clubName: string;
    country: Country;
    height: number | null;
    reach: number | null;
    stance: "ortodoksala" | "kreisa" | "abpuseja" | null;
    coach: string | null;
    photo: string | null;
    prior: Rec;
    priorMethods: Rec;
  }[];
  events: {
    slug: string;
    name: string;
    sport: Sport;
    type: "fight_night" | "tournament";
    status: "published" | "live" | "finished";
    date: string;
    time: string;
    venue: string | null;
    city: string | null;
    org: string;
    tickets: string | null;
    image: string | null;
    divisions:
      { code: string; age: string; ageName: string; gender: Gender; weight: string }[] | null;
    bouts: DbBout[];
    /** Present only when the event has accepted participants. */
    participants?: {
      name: string;
      slug: string | null;
      country: Country;
      club: string | null;
      weight: string | null;
    }[];
  }[];
};

/* ---------- mapping ---------- */

export const STANCE_LABEL = {
  ortodoksala: "Ortodoksālā",
  kreisa: "Kreisā",
  abpuseja: "Abpusējā",
} as const;

/** 97000 → "1:37" */
export const clock = (ms: number): string => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** "3 × 5 min"; half minutes as "1,5". */
const roundsText = (n: number, minutes: number) =>
  `${n} × ${String(Number(minutes)).replace(".", ",")} min`;

function corner(c: DbCorner | null): Corner {
  if (!c || c.kind === "empty") return { n: "", tbd: true };
  if (c.kind === "fighter") return c.fighter_slug!;
  if (c.kind === "slot") return { n: c.name!, tbd: true };
  return { n: c.name!, c: c.country!, ...(c.entrant_age !== null ? { age: c.entrant_age } : {}) };
}

const WIN = { red: "r", blue: "b", draw: "n" } as const;

function bout(b: DbBout, now: Date): RawBout {
  const r = b.result;
  const live = b.status === "live";
  // A running clock stops at the round's length, as the moderator's does.
  const elapsed = Math.min(
    b.clockMs + (b.roundStartedAt ? now.getTime() - new Date(b.roundStartedAt).getTime() : 0),
    b.minutes * 60000,
  );
  const total = (rounds: [number, number][]) =>
    rounds.reduce<[number, number]>((a, x) => [a[0] + x[0], a[1] + x[1]], [0, 0]);
  return {
    r: corner(b.red),
    b: corner(b.blue),
    w: b.weight,
    rounds: roundsText(b.rounds, b.minutes),
    ...(b.title ? { title: b.title } : {}),
    ...(b.note ? { note: b.note } : {}),
    ...(b.stage ? { stage: b.stage, div: b.division ?? undefined } : {}),
    ...(b.schedule ? { time: b.schedule } : {}),
    // A no contest has no winner to show yet on the public site; it is listed without a result.
    ...(r && r.winner !== "nc"
      ? {
          res: {
            win: WIN[r.winner],
            // DQ is shown as a decision-type result until the public site has its own label.
            m: (r.method === "DQ" || !r.method ? "DEC" : r.method) as Method,
            d: r.detail,
            rd: r.round,
            t: r.time,
          },
        }
      : {}),
    ...(live
      ? {
          live: {
            rd: b.round ?? 1,
            t: clock(elapsed),
            cards: b.judges.map((j) => total(j.rounds)),
          },
        }
      : {}),
    judges: b.judges.map((j) => j.name),
    ...(r ? { scores: b.judges.map((j) => ({ j: j.name, rounds: j.rounds })) } : {}),
  };
}

/** The snapshot in load()'s shapes. `now` only moves a running live clock. */
export function fromSnapshot(s: DbSnapshot, now: Date = new Date()): Loaded {
  const fighters: RawFighter[] = s.fighters.map((f) => ({
    id: f.slug,
    n: f.name,
    ...(f.nickname ? { nick: f.nickname } : {}),
    sport: f.sport,
    w: f.weight,
    club: f.clubName,
    clubId: f.clubSlug,
    c: f.country,
    age: f.age,
    h: f.height ?? 0,
    reach: f.reach ?? 0,
    stance: f.stance ? STANCE_LABEL[f.stance] : "",
    coach: f.coach ?? "",
    base: [...f.prior] as Rec,
    bm: [...f.priorMethods] as Rec,
    photo: f.photo,
  }));

  // A bout can only name fighters the snapshot holds (approved ones); anyone else shows as a name.
  const known = new Set(fighters.map((f) => f.id));
  const events = s.events.map((e) => ({
    id: e.slug,
    n: e.name,
    sport: e.sport,
    date: e.date,
    time: e.time,
    city: e.city ?? "",
    venue: e.venue ?? "",
    org: e.org,
    ...(e.tickets ? { tickets: e.tickets } : {}),
    ...(e.type === "tournament" ? { bracket: true } : {}),
    ...(e.status === "live" ? { live: true } : {}),
    image: e.image,
    bouts: e.bouts.map((b) => {
      const x = bout(b, now);
      for (const k of ["r", "b"] as const) {
        const c = x[k];
        if (typeof c === "string" && !known.has(c))
          x[k] = { n: b[k === "r" ? "red" : "blue"]?.name ?? "" };
      }
      return x;
    }),
    ...(e.divisions
      ? {
          divs: e.divisions.map((d) => ({ id: d.code, a: d.age, g: d.gender, label: d.weight })),
          ageNames: Object.fromEntries(e.divisions.map((d) => [d.age, d.ageName])),
        }
      : {}),
    ...(e.participants?.length
      ? {
          participants: e.participants.map((p) => ({
            n: p.name,
            c: p.country,
            ...(p.slug && known.has(p.slug) ? { id: p.slug } : {}),
            ...(p.club ? { club: p.club } : {}),
            ...(p.weight ? { w: p.weight } : {}),
          })),
        }
      : {}),
  }));

  return { fighters, events };
}
