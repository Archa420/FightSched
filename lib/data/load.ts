/**
 * The one way into the demo data: reads docs/demo/demo-data.json and turns it into the shapes the
 * adapter in ./index.ts works with. Participants are resolved, dates are shifted to today, and the
 * stored judges and scores are kept. Nothing is derived here: records and stats are built in ./index.ts.
 */
import json from "@/docs/demo/demo-data.json";
import type {
  Corner,
  Country,
  Division,
  Gender,
  Method,
  RawBout,
  RawEvent,
  RawFighter,
  Rec,
  Sport,
  Stage,
} from "@/lib/demo/types";

/* ---------- the file's shapes ---------- */

export type JsonParticipant =
  | { fighterId: string }
  | { name: string; country: Country; age?: number }
  | { tbd: true; label: string };

type JsonBout = {
  index: number;
  weight: string;
  rounds: string;
  title?: string;
  note?: string;
  stage?: Stage;
  division?: string;
  time?: string;
  red: JsonParticipant;
  blue: JsonParticipant;
  result?: {
    winner: "red" | "blue" | "draw";
    method: Method;
    detail: string;
    round: number;
    time: string;
  };
  live?: { round: number; clock: string; cards: [number, number][] };
  judges: string[];
  scores?: { judge: string; rounds: [number, number][] }[];
};

type JsonEvent = {
  id: string;
  name: string;
  type: "fightNight" | "tournament";
  sport: Sport;
  date: string;
  time: string;
  city: string;
  venue: string;
  org: string;
  tickets: string | null;
  live: boolean;
  image: string | null;
  divisions?: { id: string; age: string; ageName: string; gender: Gender; weight: string }[];
  bouts: JsonBout[];
};

export type DemoFile = {
  about: { exportDate: string; timeZone: string } & Record<string, unknown>;
  fighters: {
    id: string;
    name: string;
    nickname?: string;
    sport: Sport;
    weight: string;
    club: string;
    country: Country;
    age: number;
    height: number;
    reach: number;
    stance: string;
    coach: string;
    priorRecord: number[];
    priorMethods: Record<Method, number>;
    photo: string | null;
  }[];
  clubs: { id: string; name: string }[];
  events: JsonEvent[];
  fixtures: Record<string, unknown>;
};

export const DEMO = json as unknown as DemoFile;

/* ---------- loading ---------- */

/** Days between two YYYY-MM-DD calendar days (b − a). */
export function dayDiff(a: string, b: string): number {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 864e5);
}

/** A YYYY-MM-DD calendar day moved by `days`. */
export function shiftDay(date: string, days: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** {fighterId} → the fighter's id; {name, country} → an entrant; {tbd, label} → an open slot. */
export function resolveParticipant(p: JsonParticipant, fighters: Set<string>): Corner {
  if ("fighterId" in p) {
    if (!fighters.has(p.fighterId))
      throw new Error(`demo-data: unknown fighterId "${p.fighterId}"`);
    return p.fighterId;
  }
  if ("tbd" in p) return { n: p.label, tbd: true };
  return { n: p.name, c: p.country, ...(p.age !== undefined ? { age: p.age } : {}) };
}

export type Loaded = {
  fighters: RawFighter[];
  events: (RawEvent & { time: string; divs?: Division[] })[];
};

/**
 * Builds the fighters and events for the Riga calendar day `today`. Every event date moves by the
 * days between `about.exportDate` and `today`, so the live, upcoming and finished states stay put.
 */
export function load(today: string, file: DemoFile = DEMO): Loaded {
  const shift = dayDiff(file.about.exportDate, today);
  const clubName = new Map(file.clubs.map((c) => [c.id, c.name]));
  const ids = new Set(file.fighters.map((f) => f.id));

  const fighters: RawFighter[] = file.fighters.map((f) => {
    const club = clubName.get(f.club);
    if (!club) throw new Error(`demo-data: fighter "${f.id}" has unknown club "${f.club}"`);
    return {
      id: f.id,
      n: f.name,
      ...(f.nickname ? { nick: f.nickname } : {}),
      sport: f.sport,
      w: f.weight,
      club,
      clubId: f.club,
      c: f.country,
      age: f.age,
      h: f.height,
      reach: f.reach,
      stance: f.stance,
      coach: f.coach,
      base: [...f.priorRecord] as Rec,
      bm: [f.priorMethods.KO, f.priorMethods.SUB, f.priorMethods.DEC],
      photo: f.photo,
    };
  });

  const WIN = { red: "r", blue: "b", draw: "n" } as const;
  const events = file.events.map((e) => {
    const bouts: RawBout[] = e.bouts.map((b) => ({
      r: resolveParticipant(b.red, ids),
      b: resolveParticipant(b.blue, ids),
      w: b.weight,
      rounds: b.rounds,
      ...(b.title ? { title: b.title } : {}),
      ...(b.note ? { note: b.note } : {}),
      ...(b.stage ? { stage: b.stage, div: b.division } : {}),
      ...(b.time ? { time: b.time } : {}),
      ...(b.result
        ? {
            res: {
              win: WIN[b.result.winner],
              m: b.result.method,
              d: b.result.detail,
              rd: b.result.round,
              t: b.result.time,
            },
          }
        : {}),
      ...(b.live ? { live: { rd: b.live.round, t: b.live.clock, cards: b.live.cards } } : {}),
      judges: b.judges,
      ...(b.scores ? { scores: b.scores.map((s) => ({ j: s.judge, rounds: s.rounds })) } : {}),
    }));
    return {
      id: e.id,
      n: e.name,
      sport: e.sport,
      date: shiftDay(e.date, shift),
      time: e.time,
      city: e.city,
      venue: e.venue,
      org: e.org,
      ...(e.tickets ? { tickets: e.tickets } : {}),
      ...(e.type === "tournament" ? { bracket: true } : {}),
      ...(e.live ? { live: true } : {}),
      image: e.image,
      bouts,
      ...(e.divisions
        ? {
            divs: e.divisions.map((d) => ({ id: d.id, a: d.age, g: d.gender, label: d.weight })),
            ageNames: Object.fromEntries(e.divisions.map((d) => [d.age, d.ageName])),
          }
        : {}),
    };
  });

  return { fighters, events };
}
