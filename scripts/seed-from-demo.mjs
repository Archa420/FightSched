// Writes supabase/seed.sql from docs/demo/demo-data.json, so the database starts with the same
// fictional data the public site shows today. Every row is marked is_demo, so the admin can remove
// all of it at once ("Dzēst demo datus").
//
//   node scripts/seed-from-demo.mjs                 # dates moved to today (Europe/Riga)
//   node scripts/seed-from-demo.mjs --date 2026-12-03   # what CI and the fixtures use
//
// Ids are stable UUIDs derived from the demo ids, and slugs are the demo ids, so URLs don't change.
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const demo = JSON.parse(await readFile(root + "docs/demo/demo-data.json", "utf8"));

/* ---------- arguments ---------- */

const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const rigaToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Riga" }).format(new Date());
const SEED_DATE = arg("--date") ?? rigaToday();
const OUT = arg("--out") ?? root + "supabase/seed.sql";
if (!/^\d{4}-\d{2}-\d{2}$/.test(SEED_DATE))
  throw new Error(`--date must be YYYY-MM-DD, got ${SEED_DATE}`);

/* ---------- helpers ---------- */

/** RFC 4122 version 5 UUID: the same input always gives the same id. */
const NS = Buffer.from("6c1f1d4e9b7a4f0e8a2d5b3c7e9f0a1b", "hex");
export function uuid5(name) {
  const h = createHash("sha1").update(NS).update(name).digest();
  h[6] = (h[6] & 0x0f) | 0x50;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString("hex");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}
const id = (kind, key) => uuid5(`${kind}:${key}`);

const q = (v) => {
  if (v === null || v === undefined) return "null";
  if (typeof v === "number") return String(v);
  if (typeof v === "boolean") return v ? "true" : "false";
  return `'${String(v).replace(/'/g, "''")}'`;
};
const row = (vals) => `(${vals.map(q).join(", ")})`;
const insert = (table, cols, rows) =>
  rows.length
    ? `insert into public.${table} (${cols.join(", ")}) values\n  ${rows.map(row).join(",\n  ")};\n`
    : "";

const slug = (t) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function dayDiff(a, b) {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 864e5);
}
function shiftDay(date, days) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
const SHIFT = dayDiff(demo.about.exportDate, SEED_DATE);

/* ---------- organizations, clubs, venues, officials ---------- */

const orgName = [...new Set(demo.events.map((e) => e.org))];
const ORG = Object.fromEntries(orgName.map((n) => [n, id("org", slug(n))]));
const organizations = orgName.map((n) => [
  ORG[n],
  slug(n),
  n,
  /federācija/i.test(n) ? "federation" : "promoter",
  "LV",
  "approved",
  true,
]);

const clubCountry = (clubId) => demo.fighters.find((f) => f.club === clubId)?.country ?? "LV";
const clubs = demo.clubs.map((c) => [
  id("club", c.id),
  c.id,
  c.name,
  clubCountry(c.id),
  "approved",
  true,
]);

const venueKey = (e) => `${e.venue}|${e.city}`;
const VENUE = {};
for (const e of demo.events) VENUE[venueKey(e)] ??= id("venue", slug(venueKey(e)));
const venues = Object.entries(VENUE).map(([k, v]) => {
  const [name, city] = k.split("|");
  return [v, name, city, "LV", true];
});

const judgeNames = [...new Set(demo.events.flatMap((e) => e.bouts.flatMap((b) => b.judges)))];
const OFFICIAL = Object.fromEntries(judgeNames.map((n) => [n, id("official", slug(n))]));
const officials = judgeNames.map((n) => [OFFICIAL[n], n, "LV", true]);

/* ---------- age groups and divisions (tournaments) ---------- */

const FEM = {
  Jaunieši: "Jaunietes",
  Juniori: "Juniores",
  Skolēni: "Skolnieces",
  "Vecākie kadeti": "Vecākās kadetes",
  Veterāni: "Veterānes",
};
const ageGroups = new Map();
const divisions = new Map();
const DIV = {}; // `${eventId}|${code}` → division uuid
const eventDivisions = [];
for (const e of demo.events) {
  if (!e.divisions) continue;
  const org = ORG[e.org];
  e.divisions.forEach((d, i) => {
    const agKey = `${e.org}|${e.sport}|${d.age}`;
    if (!ageGroups.has(agKey))
      ageGroups.set(agKey, [
        id("age", agKey),
        e.sport,
        org,
        d.age,
        d.ageName,
        d.age === "E" ? null : (FEM[d.ageName] ?? null),
        ageGroups.size,
        true,
      ]);
    const dKey = `${e.org}|${e.sport}|${d.id}`;
    if (!divisions.has(dKey))
      divisions.set(dKey, [
        id("division", dKey),
        e.sport,
        org,
        ageGroups.get(agKey)[0],
        d.gender,
        d.id,
        d.weight,
        divisions.size,
        true,
      ]);
    DIV[`${e.id}|${d.id}`] = divisions.get(dKey)[0];
    eventDivisions.push([id("event", e.id), divisions.get(dKey)[0], i]);
  });
}

/* ---------- fighters ---------- */

const STANCE = { Ortodoksālā: "ortodoksala", Kreisā: "kreisa" };
/** Gender: from the weight text, else from a tournament division they fought in, else M. */
function genderOf(f) {
  if (/sievietes/i.test(f.weight)) return "S";
  for (const e of demo.events)
    for (const b of e.bouts)
      if ([b.red, b.blue].some((p) => p.fighterId === f.id) && b.division)
        return e.divisions.find((d) => d.id === b.division).gender;
  return "M";
}
/** Demo only: the file has ages, the database needs a birth date. Mid-year keeps the age steady. */
const birthDate = (age) => {
  const [y, m, d] = SEED_DATE.split("-").map(Number);
  return new Date(Date.UTC(y - age, m - 1, d - 180)).toISOString().slice(0, 10);
};
/** Oldest first is the order the site lists ties in, so keep the demo file's order. */
const order = (i) => new Date(Date.UTC(2026, 0, 1) + i * 1000).toISOString();
const FIGHTER = Object.fromEntries(demo.fighters.map((f) => [f.id, id("fighter", f.id)]));
const fighters = demo.fighters.map((f, i) => {
  if (!STANCE[f.stance]) throw new Error(`unknown stance ${f.stance}`);
  return [
    FIGHTER[f.id],
    f.id,
    f.name,
    f.nickname ?? null,
    birthDate(f.age),
    genderOf(f),
    f.country,
    id("club", f.club),
    f.sport,
    f.weight,
    f.height,
    f.reach,
    STANCE[f.stance],
    f.coach,
    f.photo,
    f.priorRecord[0],
    f.priorRecord[1],
    f.priorRecord[2],
    f.priorMethods.KO,
    f.priorMethods.SUB,
    f.priorMethods.DEC,
    "approved",
    true,
    order(i),
  ];
});

/* ---------- events, bouts and everything in them ---------- */

const events = [];
const bouts = [];
const corners = [];
const judges = [];
const cards = [];
const results = [];
const WIN = { red: "red", blue: "blue", draw: "draw" };

for (const [ei, e] of demo.events.entries()) {
  const date = shiftDay(e.date, SHIFT);
  const status = e.live ? "live" : date < SEED_DATE ? "finished" : "published";
  events.push([
    id("event", e.id),
    e.id,
    e.name,
    e.sport,
    e.type === "tournament" ? "tournament" : "fight_night",
    `${date} ${e.time}:00 Europe/Riga`,
    VENUE[venueKey(e)],
    ORG[e.org],
    e.tickets,
    e.image,
    status,
    true,
    order(ei),
  ]);
  for (const b of e.bouts) {
    const bid = id("bout", `${e.id}-${b.index}`);
    const m = /^(\d+) × ([\d,.]+) min$/.exec(b.rounds);
    if (!m) throw new Error(`rounds "${b.rounds}"`);
    const [rounds, minutes] = [Number(m[1]), Number(m[2].replace(",", "."))];
    const live = b.live;
    const clock = live ? live.clock.split(":").map(Number) : null;
    bouts.push([
      bid,
      id("event", e.id),
      b.index,
      b.division ? DIV[`${e.id}|${b.division}`] : null,
      b.stage ?? null,
      b.weight,
      rounds,
      minutes,
      b.title ?? null,
      e.type !== "tournament" && b.index === 0,
      b.note ?? null,
      b.time ?? null,
      b.result ? "finished" : live ? "live" : "scheduled",
      live ? live.round : null,
      live ? (clock[0] * 60 + clock[1]) * 1000 : 0,
      true,
    ]);
    for (const [corner, p] of [
      ["red", b.red],
      ["blue", b.blue],
    ]) {
      if ("fighterId" in p)
        corners.push([bid, corner, FIGHTER[p.fighterId], null, null, null, null]);
      else if ("tbd" in p) corners.push([bid, corner, null, null, null, null, p.label]);
      else corners.push([bid, corner, null, p.name, p.country, p.age ?? null, null]);
    }
    b.judges.forEach((j, seat) => judges.push([bid, seat + 1, OFFICIAL[j]]));
    for (const s of b.scores ?? [])
      s.rounds.forEach(([r, bl], i) => cards.push([bid, OFFICIAL[s.judge], i + 1, r, bl]));
    if (live) {
      // A live bout's cards are each judge's totals so far; the demo is in round 2, so they are round 1.
      if (live.round !== 2) throw new Error("live cards can only be split for round 2");
      b.judges.forEach((j, i) =>
        cards.push([bid, OFFICIAL[j], 1, live.cards[i][0], live.cards[i][1]]),
      );
    }
    if (b.result) {
      const r = b.result;
      results.push([bid, WIN[r.winner], r.method, r.detail, r.round, r.time]);
    }
  }
}

/* ---------- write ---------- */

const sql = `-- Generated by scripts/seed-from-demo.mjs from docs/demo/demo-data.json. Do not edit.
-- Seed date: ${SEED_DATE} (demo export ${demo.about.exportDate}, dates moved by ${SHIFT} days).
-- Fictional data. Every row is_demo = true: the admin can remove it with purge_demo_data().

select set_config('app.skip_audit', 'on', false);

${insert("organizations", ["id", "slug", "name", "kind", "country", "status", "is_demo"], organizations)}
${insert("clubs", ["id", "slug", "name", "country", "status", "is_demo"], clubs)}
${insert("venues", ["id", "name", "city", "country", "is_demo"], venues)}
${insert("officials", ["id", "full_name", "country", "is_demo"], officials)}
${insert("age_groups", ["id", "sport", "organization_id", "code", "name", "name_female", "sort", "is_demo"], [...ageGroups.values()])}
${insert("divisions", ["id", "sport", "organization_id", "age_group_id", "gender", "code", "weight_label", "sort", "is_demo"], [...divisions.values()])}
${insert("fighters", ["id", "slug", "full_name", "nickname", "birth_date", "gender", "country", "club_id", "sport", "weight_label", "height_cm", "reach_cm", "stance", "coach_name", "photo_path", "prior_w", "prior_l", "prior_d", "prior_ko", "prior_sub", "prior_dec", "status", "is_demo", "created_at"], fighters)}
${insert("events", ["id", "slug", "name", "sport", "type", "starts_at", "venue_id", "organization_id", "tickets_text", "image_path", "status", "is_demo", "created_at"], events)}
${insert("event_divisions", ["event_id", "division_id", "sort"], eventDivisions)}
${insert("bouts", ["id", "event_id", "position", "division_id", "stage", "weight_label", "rounds", "round_minutes", "title", "is_main_event", "note", "schedule_label", "status", "current_round", "clock_paused_ms", "is_demo"], bouts)}
${insert("bout_corners", ["bout_id", "corner", "fighter_id", "entrant_name", "entrant_country", "entrant_age", "slot_label"], corners)}
${insert("judge_assignments", ["bout_id", "seat", "official_id"], judges)}
${insert("scorecards", ["bout_id", "official_id", "round", "red", "blue"], cards)}
${insert("results", ["bout_id", "winner", "method", "detail", "round", "time"], results)}
update public.events set published_at = created_at where status <> 'draft';

select set_config('app.skip_audit', 'off', false);
`;

await writeFile(OUT, sql);
console.log(
  `seed: ${OUT.replace(root, "")} for ${SEED_DATE} — ${fighters.length} fighters, ${clubs.length} clubs, ` +
    `${events.length} events, ${bouts.length} bouts, ${cards.length} round scores`,
);
