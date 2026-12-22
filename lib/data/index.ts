/**
 * The one data adapter. Every page reads through `getData()` (./source), which calls `demo(now, loaded)`
 * with the database snapshot, or `demo(now)` with the demo file.
 * Each function is ported 1:1 from docs/prototype/cinu-kalendars.html (v14); the names match the
 * prototype's so the two can be compared side by side. Nothing here formats HTML.
 */
import { load, type Loaded } from "./load";
import {
  effectiveWeight,
  matchFighter,
  type FighterKey,
  type SportFilter,
  type TeamSort,
} from "./filters";
export type { SportFilter, TeamSort };
import type {
  Corner,
  Country,
  Division,
  Entrant,
  RawBout,
  RawEvent,
  RawFighter,
  Rec,
  Side,
  Sport,
  WinMethods,
} from "@/lib/demo/types";
import { daysTo, rigaDay, rigaInstant } from "./time";
import { rigaParts } from "@/lib/domain/lv";
import { nextPick as nextPickOf, type Pick } from "./pick";

export const GENDER: Record<"M" | "S", string> = { M: "Vīrieši", S: "Sievietes" };
/** "3 × 5 min" → 3 */
export const nRounds = (bt: RawBout): number => parseInt(bt.rounds, 10);
export type Scorecard = { j: string; rounds: [number, number][]; tot: [number, number] };
export type * from "@/lib/demo/types";

import { COUNTRY, SPORTS, STAGE } from "./labels";
export { COUNTRY, SPORTS, STAGE };
const FEM: Record<string, string> = {
  Jaunieši: "Jaunietes",
  Juniori: "Juniores",
  Skolēni: "Skolnieces",
  "Vecākie kadeti": "Vecākās kadetes",
  Veterāni: "Veterānes",
};

export type Fighter = RawFighter & { rec: Rec; wm: WinMethods; clubId: string };
export type Ev = RawEvent & { divs?: Division[] };
export type Hist = { e: Ev; bt: RawBout; i: number; side: Side; op: Corner };
export type Club = {
  id: string;
  n: string;
  members: Fighter[];
  rec: Rec;
  wm: WinMethods;
  countries: Country[];
  coaches: string[];
  sports: Sport[];
};
/** A bout with its event and index: the prototype's {e, bt, i}. */
export type BoutRef = { e: Ev; bt: RawBout; i: number };
export type Outcome = "U" | "Z" | "N";

export const slug = (t: string): string =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/* ---------- the static part: built once per Riga day ---------- */

type Db = {
  F: Fighter[];
  FX: Record<string, Fighter>;
  E: Ev[];
  EX: Record<string, Ev>;
  hist: Record<string, Hist[]>;
  CLUBS: Club[];
  CX: Record<string, Club>;
};

const dbCache = new Map<string, Db>();

/** `loaded`: the database snapshot (./from-db) or the demo file shifted to today (./load). */
function build({ fighters: F, events: E }: Loaded): Db {
  const EX = Object.fromEntries(E.map((e) => [e.id, e]));

  // History + records (prototype lines 618–634): priorRecord plus the results in the events.
  const hist: Record<string, Hist[]> = Object.fromEntries(F.map((f) => [f.id, []]));
  E.forEach((e) =>
    e.bouts.forEach((bt, i) => {
      (["r", "b"] as Side[]).forEach((side) => {
        const me = bt[side],
          op = bt[side === "r" ? "b" : "r"];
        if (typeof me !== "string") return;
        hist[me].push({ e, bt, i, side, op });
      });
    }),
  );
  const fighters: Fighter[] = F.map((f) => {
    const [w, l, d] = f.base;
    const wm: WinMethods = { KO: f.bm[0], SUB: f.bm[1], DEC: f.bm[2] };
    const rec: Rec = [w, l, d];
    hist[f.id].forEach((h) => {
      if (!h.bt.res) return;
      const r = h.bt.res;
      if (r.win === "n") rec[2]++;
      else if (r.win === h.side) {
        rec[0]++;
        wm[r.m]++;
      } else rec[1]++;
    });
    hist[f.id].sort((a, b) => b.e.date.localeCompare(a.e.date));
    return { ...f, rec, wm, clubId: f.clubId ?? slug(f.club) };
  });
  const FX2 = Object.fromEntries(fighters.map((f) => [f.id, f]));

  const m: Record<string, { id: string; n: string; members: Fighter[] }> = {};
  fighters.forEach((f) => {
    (m[f.clubId] = m[f.clubId] || { id: f.clubId, n: f.club, members: [] }).members.push(f);
  });
  const CLUBS: Club[] = Object.values(m).map((c) => {
    const rec = [0, 1, 2].map((i) => c.members.reduce((a, f) => a + f.rec[i], 0)) as Rec;
    const wm: WinMethods = { KO: 0, SUB: 0, DEC: 0 };
    c.members.forEach((f) => {
      for (const k in wm) wm[k as keyof WinMethods] += f.wm[k as keyof WinMethods];
    });
    return {
      ...c,
      rec,
      wm,
      countries: [...new Set(c.members.map((f) => f.c))],
      coaches: [...new Set(c.members.map((f) => f.coach))],
      sports: [...new Set(c.members.map((f) => f.sport))],
    };
  });
  return {
    F: fighters,
    FX: FX2,
    E,
    EX,
    hist,
    CLUBS,
    CX: Object.fromEntries(CLUBS.map((c) => [c.id, c])),
  };
}

function db(now: Date): Db {
  const today = rigaDay(now);
  let d = dbCache.get(today);
  if (!d) {
    // docs/demo/demo-data.json, with participants resolved and dates shifted to `today`.
    d = build(load(today));
    dbCache.clear();
    dbCache.set(today, d);
  }
  return d;
}

/* ---------- pure helpers that need no clock ---------- */

export const wr = (x: { rec: Rec }): number => {
  const t = x.rec[0] + x.rec[1] + x.rec[2];
  return t ? Math.round((x.rec[0] / t) * 100) : 0;
};
export const koRate = (x: { rec: Rec; wm: WinMethods }): number =>
  x.rec[0] ? Math.round((x.wm.KO / x.rec[0]) * 100) : 0;
export const outOf = (h: { bt: RawBout; side: Side }): Outcome => {
  const r = h.bt.res!;
  return r.win === "n" ? "N" : r.win === h.side ? "U" : "Z";
};
export const timeOf = (e: RawEvent): string => e.time || "19:00";
/** The prototype's startOf(e), in Riga wall time. */
export const startOf = (e: RawEvent): Date => rigaInstant(e.date, timeOf(e));
/** What the fighter search looks in: name, club and country. */
export const fighterKey = (f: Fighter): FighterKey => ({
  sport: f.sport,
  w: f.w,
  hay: f.n + " " + f.club + " " + (COUNTRY[f.c] || ""),
});
export const isF = (x: Corner): x is string => typeof x === "string";

/* ---------- the adapter ---------- */

/** `loaded` comes from the database; without it the demo file is used. */
export function demo(now: Date, loaded?: Loaded) {
  const { F, FX, E, EX, hist, CLUBS, CX } = loaded ? build(loaded) : db(now);

  const nameOf = (x: Corner) => (typeof x === "string" ? FX[x].n : x.n);
  const who = (x: Corner): (Fighter | Entrant) & { c?: Country } =>
    typeof x === "string" ? FX[x] : x;
  const isTbd = (x: Corner) => typeof x !== "string" && !!x.tbd;
  const nm = (x: Corner) => (isTbd(x) ? "Vēl nav zināms" : nameOf(x));
  const sur = (x: Corner) => (isTbd(x) ? "?" : nameOf(x).split(" ").slice(-1)[0]);
  const shortName = (x: Corner) => {
    if (isTbd(x)) return (x as Entrant).n;
    const n = nameOf(x).split(" ");
    return n.length > 1 ? n[0][0] + ". " + n.slice(1).join(" ") : n[0];
  };
  const recOf = (x: Corner) => (isF(x) ? FX[x].rec.join("-") : "");
  const subOf = (x: Corner) => {
    if (typeof x === "string" || x.tbd) return "";
    return x.age ? `${x.age} g.` : (x.c && COUNTRY[x.c]) || "";
  };

  const upcoming = (e: RawEvent) => daysTo(e.date, now) >= 0;
  /**
   * Live today, or since yesterday when an evening runs past midnight (until 06:00 in Riga). The
   * date check keeps a live flag left in old demo data from showing as live for days.
   */
  const isLive = (e: RawEvent) => {
    if (!e.live) return false;
    const days = daysTo(e.date, now);
    return days === 0 || (days === -1 && rigaParts(now).hour < 6);
  };
  /** The prototype's statusOf, as data: live, or the relative/short date text. */
  const upcomingEvents = () => E.filter(upcoming).sort((a, b) => a.date.localeCompare(b.date));
  const resultsFeed = (sport: SportFilter = "all"): BoutRef[] =>
    E.filter((e) => (!upcoming(e) || isLive(e)) && (sport === "all" || e.sport === sport))
      .sort((a, b) => b.date.localeCompare(a.date))
      .flatMap((e) =>
        e.bouts
          .map((bt, i) => ({ e, bt, i }))
          .filter((x) => x.bt.res && (!e.bracket || x.bt.stage === "F")),
      );
  const latestResults = (n = 6): BoutRef[] => {
    const per: Record<string, number> = {},
      out: BoutRef[] = [];
    for (const x of resultsFeed()) {
      per[x.e.id] = (per[x.e.id] || 0) + 1;
      if (per[x.e.id] <= 2) out.push(x);
      if (out.length === n) break;
    }
    return out;
  };
  const heroEvent = (): Ev | undefined => {
    const up = upcomingEvents().filter((e) => !isLive(e));
    return up.find((x) => !x.bracket) || up[0];
  };
  const topFighters = (n = 5) =>
    F.filter((f) => f.rec[0] + f.rec[1] + f.rec[2] >= 5)
      .sort((a, b) => wr(b) - wr(a) || b.rec[0] - a.rec[0])
      .slice(0, n);
  const topClubs = (n = 5) =>
    [...CLUBS].sort((a, b) => wr(b) - wr(a) || b.rec[0] - a.rec[0]).slice(0, n);
  const liveBout = (): BoutRef | null => {
    const e = E.find(isLive);
    if (!e) return null;
    const i = e.bouts.findIndex((b) => b.live);
    return { e, bt: e.bouts[i], i };
  };

  /* lists */
  const eventsList = (when: "upcoming" | "past", sport: SportFilter) =>
    E.filter(
      (e) =>
        (sport === "all" || e.sport === sport) &&
        (when === "upcoming" ? upcoming(e) : !upcoming(e)),
    ).sort((a, b) =>
      when === "upcoming" ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date),
    );
  const weightsFor = (sport: SportFilter) => [
    ...new Set(F.filter((f) => sport === "all" || f.sport === sport).map((f) => f.w)),
  ];
  const fightersList = (sport: SportFilter, weight: string, q: string) => {
    const w = effectiveWeight(weightsFor(sport), weight);
    return F.filter((f) => matchFighter(fighterKey(f), sport, w, q)).sort(
      (a, b) => b.rec[0] - a.rec[0],
    );
  };
  const TEAM_SORT: Record<TeamSort, (a: Club, b: Club) => number> = {
    wr: (a, b) => wr(b) - wr(a) || b.rec[0] - a.rec[0],
    wins: (a, b) => b.rec[0] - a.rec[0],
    ko: (a, b) => koRate(b) - koRate(a),
    size: (a, b) => b.members.length - a.members.length || wr(b) - wr(a),
  };
  const teamsList = (sport: SportFilter, sort: TeamSort) =>
    CLUBS.filter((c) => sport === "all" || c.sports.includes(sport as Sport)).sort(TEAM_SORT[sort]);

  /* events and brackets */
  const divBouts = (e: Ev, d: string): BoutRef[] =>
    e.bouts.map((bt, i) => ({ e, bt, i })).filter((x) => x.bt.div === d);
  const divStatus = (e: Ev, d: string): "live" | "done" | "notiek" | "upcoming" => {
    const b = divBouts(e, d).map((x) => x.bt);
    if (b.some((x) => x.live) && isLive(e)) return "live";
    if (b.every((x) => x.res)) return "done";
    if (b.some((x) => x.res)) return "notiek";
    return "upcoming";
  };
  const champion = (e: Ev, d: string): string | null => {
    const f = divBouts(e, d).find((x) => x.bt.stage === "F");
    return f && f.bt.res && f.bt.res.win !== "n" ? nameOf(f.bt[f.bt.res.win]) : null;
  };
  const divLabel = (e: Ev, d: string | undefined): string => {
    const x = (e.divs || []).find((v) => v.id === d);
    if (!x) return "";
    const an = e.ageNames?.[x.a] ?? x.a;
    return `${x.a === "E" ? GENDER[x.g] : x.g === "S" ? FEM[an] || an : an}, ${x.label}`;
  };
  /** Default bracket pick: the live division, else the first bout's, else the first. */
  const defaultPick = (e: Ev) => {
    const lv = e.bouts.find((b) => b.live),
      divs = e.divs || [];
    const d = divs.find((x) => x.id === (lv ? lv.div : e.bouts[0].div)) || divs[0];
    return { a: d.a, g: d.g, d: d.id as string | null };
  };
  /** The prototype's click handler for data-pick; see ./pick (shared with the client). */
  const nextPick = (e: Ev, p: Pick, k: "a" | "g" | "d", v: string) =>
    nextPickOf(e.divs || [], p, k, v);
  const ageGroups = (e: Ev) =>
    [...new Set((e.divs || []).map((d) => d.a))].map((a) => [a, e.ageNames?.[a] ?? a] as const);
  const parseKey = (key: string): BoutRef | null => {
    const cut = key.lastIndexOf("-"),
      e = EX[key.slice(0, cut)],
      i = +key.slice(cut + 1);
    const bt = e && Number.isInteger(i) ? e.bouts[i] : undefined;
    return e && bt ? { e, bt, i } : null;
  };
  /** Stored judges' cards (demo-data.json), with each judge's total. Null for unfinished bouts. */
  const scorecards = (e: Ev, i: number): Scorecard[] | null => {
    const bt = e.bouts[i];
    if (!bt.res || !bt.scores) return null;
    return bt.scores.map((c) => ({
      j: c.j,
      rounds: c.rounds,
      tot: c.rounds.reduce<[number, number]>((a, q) => [a[0] + q[0], a[1] + q[1]], [0, 0]),
    }));
  };
  const judges = (e: Ev, i: number): string[] => e.bouts[i].judges ?? [];

  /* fighter and team pages */
  const fighterPage = (id: string) => {
    const f = FX[id];
    if (!f) return null;
    const h = hist[id],
      up = h.filter((x) => !x.bt.res),
      past = h.filter((x) => x.bt.res);
    let s = 0,
      k: Outcome | null = null;
    for (const x of past) {
      const o = outOf(x);
      if (k === null) k = o;
      if (o !== k) break;
      s++;
    }
    return { f, up, past, streak: { n: s, k } };
  };
  const formOf = (x: Corner, e: Ev) =>
    isF(x) ? hist[x].filter((h) => h.bt.res && h.e !== e).slice(0, 4) : null;
  const teamPage = (id: string) => {
    const c = CX[id];
    if (!c) return null;
    const members = [...c.members].sort((a, b) => wr(b) - wr(a));
    const results = c.members
      .flatMap((f) => hist[f.id].filter((x) => x.bt.res).map((x) => ({ ...x, f })))
      .sort((a, b) => b.e.date.localeCompare(a.e.date));
    return { c, members, results };
  };

  return {
    now,
    F,
    FX,
    E,
    EX,
    CLUBS,
    CX,
    hist,
    nameOf,
    who,
    isTbd,
    nm,
    sur,
    shortName,
    recOf,
    subOf,
    upcoming,
    isLive,
    upcomingEvents,
    resultsFeed,
    latestResults,
    heroEvent,
    topFighters,
    topClubs,
    liveBout,
    eventsList,
    weightsFor,
    fightersList,
    teamsList,
    divBouts,
    divStatus,
    champion,
    divLabel,
    defaultPick,
    nextPick,
    ageGroups,
    parseKey,
    scorecards,
    judges,
    fighterPage,
    formOf,
    teamPage,
    daysTo: (date: string) => daysTo(date, now),
  };
}

export type Demo = ReturnType<typeof demo>;
