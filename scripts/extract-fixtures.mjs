// Reads the expected values straight out of the approved prototype, so the app's tests compare
// against the prototype's own functions instead of hand-typed numbers.
//
//   node scripts/extract-fixtures.mjs        → tests/fixtures/prototype.json
//
// The clock is frozen at FIXTURE_NOW in Europe/Riga, the same instant the unit tests use.
import { chromium } from "@playwright/test";
import { writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";

export const FIXTURE_NOW = "2026-12-03T12:00:00+02:00";

const root = fileURLToPath(new URL("..", import.meta.url));
const proto = pathToFileURL(root + "docs/prototype/cinu-kalendars.html").href;

const browser = await chromium.launch();
const context = await browser.newContext({ timezoneId: "Europe/Riga", locale: "lv-LV" });
const page = await context.newPage();
// No network: block the Google Fonts request the prototype makes.
await page.route(/^https?:/, (r) => r.abort());
await page.clock.install({ time: new Date(FIXTURE_NOW) });
await page.goto(proto, { waitUntil: "domcontentloaded" });

const data = await page.evaluate(() => {
  const key = ({ e, i }) => `${e.id}-${i}`;
  const sports = ["all", "mma", "boks", "kik"];
  const he = heroEvent();
  const side = (x) => (typeof x === "string" ? x : { ...x });
  const teamBy = {
    wr: (a, b) => wr(b) - wr(a) || b.rec[0] - a.rec[0],
    wins: (a, b) => b.rec[0] - a.rec[0],
    ko: (a, b) => koRate(b) - koRate(a),
    size: (a, b) => b.members.length - a.members.length || wr(b) - wr(a),
  };
  return {
    now: new Date().toISOString(),
    home: {
      hero: he ? he.id : null,
      upcoming: upcomingEvents()
        .filter((e) => e !== he)
        .slice(0, 3)
        .map((e) => e.id),
      latestResults: latestResults().map(key),
      topFighters: topFighters().map((f) => ({ id: f.id, rec: f.rec.join("-"), wr: wr(f) })),
      topClubs: topClubs().map((c) => ({ id: c.id, wr: wr(c), rec: c.rec.join("-") })),
      liveStrip:
        document
          .createRange()
          .createContextualFragment(liveStrip())
          .querySelector("a")
          ?.getAttribute("href") ?? null,
      countdownAt: he ? startOf(he).toISOString() : null,
    },
    fighters: F.map((f) => ({
      id: f.id,
      rec: f.rec,
      wm: f.wm,
      wr: wr(f),
      ko: koRate(f),
      clubId: f.clubId,
      hist: hist[f.id].map((h) => `${h.e.id}-${h.e.bouts.indexOf(h.bt)}:${h.side}`),
    })),
    clubs: CLUBS.map((c) => ({
      id: c.id,
      n: c.n,
      rec: c.rec,
      wm: c.wm,
      members: c.members.map((f) => f.id),
      countries: c.countries,
      coaches: c.coaches,
      sports: c.sports,
    })),
    teamSort: Object.fromEntries(
      sports.map((s) => [
        s,
        Object.fromEntries(
          Object.entries(teamBy).map(([k, fn]) => [
            k,
            CLUBS.filter((c) => s === "all" || c.sports.includes(s))
              .sort(fn)
              .map((c) => c.id),
          ]),
        ),
      ]),
    ),
    results: Object.fromEntries(sports.map((s) => [s, resultsFeed(s).map(key)])),
    events: Object.fromEntries(
      ["upcoming", "past"].flatMap((when) =>
        sports.map((s) => [
          `${when}:${s}`,
          E.filter(
            (e) =>
              (s === "all" || e.sport === s) && (when === "upcoming" ? upcoming(e) : !upcoming(e)),
          )
            .sort((a, b) =>
              when === "upcoming" ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date),
            )
            .map((e) => e.id),
        ]),
      ),
    ),
    fightersList: Object.fromEntries(
      sports.map((s) => [
        s,
        F.filter((f) => s === "all" || f.sport === s)
          .sort((a, b) => b.rec[0] - a.rec[0])
          .map((f) => f.id),
      ]),
    ),
    live: E.filter(isLive).map((e) => e.id),
    upcomingAll: E.filter(upcoming).map((e) => e.id),
    brackets: E.filter((e) => e.bracket).map((e) => ({
      id: e.id,
      divs: e.divs,
      pick: pick(e),
      ages: AGES[e.sport].filter(([a]) => e.divs.some((d) => d.a === a)).map(([a]) => a),
      status: Object.fromEntries(e.divs.map((d) => [d.id, divStatus(e, d.id)])),
      champion: Object.fromEntries(e.divs.map((d) => [d.id, champion(e, d.id)])),
      labels: Object.fromEntries(e.divs.map((d) => [d.id, divLabel(e, d.id)])),
      bouts: e.bouts.map((bt) => ({ ...bt, r: side(bt.r), b: side(bt.b) })),
    })),
    judges: Object.fromEntries(E.map((e) => [e.id, judgesFor(e)])),
    scorecards: Object.fromEntries(
      E.flatMap((e) =>
        e.bouts.map((bt, i) => [`${e.id}-${i}`, scorecards(e, i)]).filter(([, s]) => s),
      ),
    ),
  };
});

await browser.close();
const out = root + "tests/fixtures/prototype.json";
await mkdir(root + "tests/fixtures", { recursive: true });
await writeFile(out, JSON.stringify(data, null, 1) + "\n");
console.log(
  `wrote ${out}: ${Object.keys(data.scorecards).length} scorecards, ${data.fighters.length} fighters`,
);
