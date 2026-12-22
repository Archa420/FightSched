/**
 * Proves the data adapter computes exactly what the approved prototype computes.
 * Expected values come from tests/fixtures/prototype.json, which scripts/extract-fixtures.mjs reads
 * out of docs/prototype/cinu-kalendars.html with the clock frozen at the same instant.
 */
import { describe, expect, it } from "vitest";
import fixtures from "@/tests/fixtures/prototype.json";
import { demo, koRate, startOf, wr, type SportFilter, type TeamSort } from "@/lib/data";
import { load } from "@/lib/data/load";

const NOW = new Date("2026-12-03T12:00:00+02:00");
const d = demo(NOW);
const key = ({ e, i }: { e: { id: string }; i: number }) => `${e.id}-${i}`;
const SPORTS: SportFilter[] = ["all", "mma", "boks", "kik"];

describe("home lists", () => {
  it("picks the same hero event and countdown target", () => {
    const he = d.heroEvent()!;
    expect(he.id).toBe(fixtures.home.hero);
    expect(startOf(he).toISOString()).toBe(fixtures.home.countdownAt);
  });

  it("lists the same upcoming events", () => {
    const he = d.heroEvent();
    const up = d
      .upcomingEvents()
      .filter((e) => e !== he)
      .slice(0, 3)
      .map((e) => e.id);
    expect(up).toEqual(fixtures.home.upcoming);
  });

  it("lists the same latest results", () => {
    expect(d.latestResults().map(key)).toEqual(fixtures.home.latestResults);
  });

  it("ranks the same top fighters and teams", () => {
    expect(d.topFighters().map((f) => ({ id: f.id, rec: f.rec.join("-"), wr: wr(f) }))).toEqual(
      fixtures.home.topFighters,
    );
    expect(d.topClubs().map((c) => ({ id: c.id, wr: wr(c), rec: c.rec.join("-") }))).toEqual(
      fixtures.home.topClubs,
    );
  });

  it("finds the same live event", () => {
    expect(d.E.filter(d.isLive).map((e) => e.id)).toEqual(fixtures.live);
    expect(d.liveBout() && `#e-${d.liveBout()!.e.id}`).toBe(fixtures.home.liveStrip);
    expect(d.E.filter(d.upcoming).map((e) => e.id)).toEqual(fixtures.upcomingAll);
  });
});

describe("records", () => {
  it.each(fixtures.fighters.map((f) => [f.id, f] as const))("%s", (id, f) => {
    const x = d.FX[id];
    expect(x.rec).toEqual(f.rec);
    expect(x.wm).toEqual(f.wm);
    expect(wr(x)).toBe(f.wr);
    expect(koRate(x)).toBe(f.ko);
    expect(x.clubId).toBe(f.clubId);
    expect(d.hist[id].map((h) => `${h.e.id}-${h.i}:${h.side}`)).toEqual(f.hist);
  });

  it("builds the same clubs in the same order", () => {
    expect(
      d.CLUBS.map((c) => ({
        id: c.id,
        n: c.n,
        rec: c.rec,
        wm: c.wm,
        members: c.members.map((f) => f.id),
        countries: c.countries,
        coaches: c.coaches,
        sports: c.sports,
      })),
    ).toEqual(fixtures.clubs);
  });
});

describe("team sort orders", () => {
  for (const s of SPORTS)
    for (const sort of ["wr", "wins", "ko", "size"] as TeamSort[])
      it(`${s} / ${sort}`, () => {
        expect(d.teamsList(s, sort).map((c) => c.id)).toEqual(
          (fixtures.teamSort as Record<string, Record<string, string[]>>)[s][sort],
        );
      });
});

describe("results and lists", () => {
  it.each(SPORTS)("results feed for %s", (s) => {
    const expected = (fixtures.results as Record<string, string[]>)[s];
    expect(d.resultsFeed(s).map(key)).toEqual(expected);
    expect(d.resultsFeed(s)).toHaveLength(expected.length);
  });

  it.each(["upcoming", "past"].flatMap((w) => SPORTS.map((s) => [w, s] as const)))(
    "events %s / %s",
    (w, s) => {
      expect(d.eventsList(w as "upcoming" | "past", s).map((e) => e.id)).toEqual(
        (fixtures.events as Record<string, string[]>)[`${w}:${s}`],
      );
    },
  );

  it.each(SPORTS)("fighters for %s", (s) => {
    expect(d.fightersList(s, "all", "").map((f) => f.id)).toEqual(
      (fixtures.fightersList as Record<string, string[]>)[s],
    );
  });
});

describe("brackets", () => {
  const brackets = fixtures.brackets as unknown as {
    id: string;
    divs: unknown;
    pick: unknown;
    ages: string[];
    status: Record<string, string>;
    champion: Record<string, string | null>;
    labels: Record<string, string>;
    bouts: unknown;
  }[];
  it.each(brackets.map((b) => [b.id, b] as const))("%s", (id, b) => {
    const e = d.EX[id];
    expect(e.divs).toEqual(b.divs);
    expect(d.defaultPick(e)).toEqual(b.pick);
    expect(d.ageGroups(e).map(([a]) => a)).toEqual(b.ages);
    for (const div of e.divs!) {
      expect(d.divStatus(e, div.id)).toBe(b.status[div.id]);
      expect(d.champion(e, div.id)).toBe(b.champion[div.id]);
      expect(d.divLabel(e, div.id)).toBe(b.labels[div.id]);
    }
    // Every generated entrant, result and time matches.
    expect(
      JSON.parse(JSON.stringify(e.bouts.map(({ judges: _j, scores: _s, ...bt }) => bt))),
    ).toEqual(b.bouts);
  });
});

describe("judges and scorecards", () => {
  it("has the same three judges on every bout", () => {
    const judges = fixtures.judges as Record<string, string[]>;
    expect(Object.keys(judges)).toEqual(d.E.map((e) => e.id));
    for (const e of d.E) e.bouts.forEach((_, i) => expect(d.judges(e, i)).toEqual(judges[e.id]));
  });

  it("produces the same card for every finished bout", () => {
    const cards = fixtures.scorecards as Record<string, unknown>;
    const mine = Object.fromEntries(
      d.E.flatMap((e) =>
        e.bouts.map((_, i) => [`${e.id}-${i}`, d.scorecards(e, i)] as const).filter(([, s]) => s),
      ),
    );
    expect(Object.keys(mine)).toEqual(Object.keys(cards));
    expect(mine).toEqual(cards);
  });
});

describe("an evening past midnight", () => {
  const data = load("2026-12-03");
  it("is still live after midnight, until 06:00 in Riga", () => {
    const late = demo(new Date("2026-12-04T01:30:00+02:00"), data);
    expect(late.E.filter(late.isLive).map((e) => e.id)).toEqual(fixtures.live);
    expect(late.liveBout()).not.toBeNull();
    const morning = demo(new Date("2026-12-04T06:00:00+02:00"), data);
    expect(morning.E.filter(morning.isLive)).toEqual([]);
    const nextNight = demo(new Date("2026-12-05T01:00:00+02:00"), data);
    expect(nextNight.E.filter(nextNight.isLive)).toEqual([]);
  });
});
