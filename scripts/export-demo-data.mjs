// One-off export: writes docs/demo/demo-data.json, the single demo data file every page reads.
//
//   node scripts/export-demo-data.mjs
//
// Values come from the approved prototype (docs/prototype/cinu-kalendars.html, v14): its embedded
// fighters and events, its seeded tournament generator and its seeded judges' cards. Everything the
// generator produced is written out, so nothing is random at runtime. The `fixtures` block is copied
// from tests/fixtures/prototype.json, which scripts/extract-fixtures.mjs reads from the prototype.
//
// scripts/prototype/raw.ts and generate.ts hold the prototype data and generator for this script.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { RAW_FIGHTERS, rawEvents } from "./prototype/raw.ts";
import { AGES, addDivisions, judgesFor, scorecards } from "./prototype/generate.ts";

const EXPORT_DATE = "2026-12-03";
const TIMES = {
  bfn14: "19:00",
  zr7: "18:00",
  dk26: "17:00",
  rk26: "11:00",
  kgp26: "12:00",
  bfn13: "19:00",
  zr6: "18:00",
  dk25: "17:00",
};
const root = fileURLToPath(new URL("..", import.meta.url));
const slug = (t) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const FX = Object.fromEntries(RAW_FIGHTERS.map((f) => [f.id, f]));
const nameOf = (x) => (typeof x === "string" ? FX[x].n : x.n);

const events = rawEvents(EXPORT_DATE);
const divisions = addDivisions(events, nameOf);

const participant = (x) =>
  typeof x === "string"
    ? { fighterId: x }
    : x.tbd
      ? { tbd: true, label: x.n }
      : { name: x.n, country: x.c, ...(x.age !== undefined ? { age: x.age } : {}) };

const clubs = [];
for (const f of RAW_FIGHTERS)
  if (!clubs.some((c) => c.id === slug(f.club))) clubs.push({ id: slug(f.club), name: f.club });

const proto = JSON.parse(await readFile(root + "tests/fixtures/prototype.json", "utf8"));

const data = {
  about: {
    title: "Cīņu kalendārs — demo dati",
    note: "Izdomāti dati. All people, clubs and events are fictional.",
    exportDate: EXPORT_DATE,
    timeZone: "Europe/Riga",
    source: "docs/prototype/cinu-kalendars.html (v14)",
    fields: {
      dates:
        "events[].date is a Europe/Riga calendar day at exportDate. On load every date moves by the whole days between exportDate and today in Europe/Riga, so the states stay the same: one event live today, three upcoming fight nights, four finished events.",
      records:
        "A fighter's record is priorRecord [wins, losses, draws] plus the results of their bouts in events. Win methods are priorMethods plus their wins by method. Neither is stored.",
      stats:
        "Win % = round(wins / (wins + losses + draws) × 100). KO % = round(KO/TKO wins / wins × 100). A club's record and methods are the sums over its members; its countries, coaches and sports come from its members.",
      participants:
        "bouts[].red and bouts[].blue are {fighterId} for a fighter with a profile, {name, country, age?} for an entrant without one, or {tbd: true, label} for an undecided bracket slot.",
      results:
        "result.winner is red, blue or draw. result.method is KO (KO and TKO), SUB or DEC; result.detail is the Latvian description; round and time are where it ended.",
      live: "event.live marks today's event as running; bouts[].live is the bout in progress: round, clock and each judge's card so far.",
      scores:
        "bouts[].judges are the three judges. bouts[].scores, for finished bouts, are each judge's rounds as [red, blue]; a stoppage has no score for the round it ended in.",
      fixtures:
        "Expected values read from the approved prototype at exportDate 12:00 Europe/Riga. Tests compare the app against them.",
    },
  },
  fighters: RAW_FIGHTERS.map((f) => ({
    id: f.id,
    name: f.n,
    ...(f.nick ? { nickname: f.nick } : {}),
    sport: f.sport,
    weight: f.w,
    club: slug(f.club),
    country: f.c,
    age: f.age,
    height: f.h,
    reach: f.reach,
    stance: f.stance,
    coach: f.coach,
    priorRecord: f.base,
    priorMethods: { KO: f.bm[0], SUB: f.bm[1], DEC: f.bm[2] },
    photo: null,
  })),
  clubs,
  events: events.map((e) => {
    const judges = judgesFor(e.id);
    return {
      id: e.id,
      name: e.n,
      type: e.bracket ? "tournament" : "fightNight",
      sport: e.sport,
      date: e.date,
      time: TIMES[e.id],
      city: e.city,
      venue: e.venue,
      org: e.org,
      tickets: e.tickets ?? null,
      live: !!e.live,
      image: null,
      ...(e.bracket
        ? {
            divisions: divisions.get(e.id).map((d) => ({
              id: d.id,
              age: d.a,
              ageName: AGES[e.sport].find(([a]) => a === d.a)[1],
              gender: d.g,
              weight: d.label,
            })),
          }
        : {}),
      bouts: e.bouts.map((bt, i) => {
        const sc = scorecards(e.id, i, bt);
        return {
          index: i,
          weight: bt.w,
          rounds: bt.rounds,
          ...(bt.title ? { title: bt.title } : {}),
          ...(bt.note ? { note: bt.note } : {}),
          ...(bt.stage ? { stage: bt.stage, division: bt.div } : {}),
          ...(bt.time ? { time: bt.time } : {}),
          red: participant(bt.r),
          blue: participant(bt.b),
          ...(bt.res
            ? {
                result: {
                  winner: { r: "red", b: "blue", n: "draw" }[bt.res.win],
                  method: bt.res.m,
                  detail: bt.res.d,
                  round: bt.res.rd,
                  time: bt.res.t,
                },
              }
            : {}),
          ...(bt.live
            ? { live: { round: bt.live.rd, clock: bt.live.t, cards: bt.live.cards } }
            : {}),
          judges,
          ...(sc ? { scores: sc.map((c) => ({ judge: c.j, rounds: c.rounds })) } : {}),
        };
      }),
    };
  }),
  fixtures: {
    now: `${EXPORT_DATE}T12:00:00+02:00`,
    hero: proto.home.hero,
    upcoming: proto.home.upcoming,
    latestResults: proto.home.latestResults,
    topFighters: proto.home.topFighters,
    topClubs: proto.home.topClubs,
    countdownAt: proto.home.countdownAt,
    liveEvent: proto.live[0],
    liveBout: (() => {
      const e = events.find((x) => x.id === proto.live[0]);
      return `${e.id}-${e.bouts.findIndex((b) => b.live)}`;
    })(),
    fighters: Object.fromEntries(
      proto.fighters.map((f) => [
        f.id,
        { record: f.rec, methods: f.wm, winPct: f.wr, koPct: f.ko },
      ]),
    ),
    clubs: Object.fromEntries(
      proto.clubs.map((c) => [c.id, { record: c.rec, members: c.members }]),
    ),
    teamSort: proto.teamSort,
    results: proto.results,
    resultsCount: Object.fromEntries(Object.entries(proto.results).map(([k, v]) => [k, v.length])),
    events: proto.events,
    fightersList: proto.fightersList,
    brackets: Object.fromEntries(
      proto.brackets.map((b) => [
        b.id,
        { pick: b.pick, status: b.status, champion: b.champion, labels: b.labels },
      ]),
    ),
  },
};

await mkdir(root + "docs/demo", { recursive: true });
await writeFile(root + "docs/demo/demo-data.json", JSON.stringify(data, null, 2) + "\n");
const bouts = data.events.reduce((n, e) => n + e.bouts.length, 0);
console.log(
  `docs/demo/demo-data.json: ${data.fighters.length} fighters, ${clubs.length} clubs, ${data.events.length} events, ${bouts} bouts`,
);
