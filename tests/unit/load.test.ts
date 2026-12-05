/** The data module: participant resolution, derived records, the date shift and the JSON fixtures. */
import { describe, expect, it } from "vitest";
import { demo, koRate, startOf, wr, type SportFilter, type TeamSort } from "@/lib/data";
import { DEMO, dayDiff, load, resolveParticipant, shiftDay } from "@/lib/data/load";
import { fmtTime, rigaParts } from "@/lib/domain/lv";

type Fx = {
  now: string;
  hero: string;
  upcoming: string[];
  latestResults: string[];
  topFighters: { id: string; rec: string; wr: number }[];
  topClubs: { id: string; wr: number; rec: string }[];
  liveEvent: string;
  liveBout: string;
  fighters: Record<string, { record: number[]; methods: object; winPct: number; koPct: number }>;
  clubs: Record<string, { record: number[]; members: string[] }>;
  teamSort: Record<string, Record<TeamSort, string[]>>;
  resultsCount: Record<string, number>;
};
const FX = DEMO.fixtures as unknown as Fx;
const EXPORT = DEMO.about.exportDate;
const at = (days: number) => new Date(`${shiftDay(EXPORT, days)}T12:00:00+02:00`);
const key = (x: { e: { id: string }; i: number }) => `${x.e.id}-${x.i}`;

describe("participants", () => {
  const ids = new Set(["kalnina"]);
  it("resolves the three shapes", () => {
    expect(resolveParticipant({ fighterId: "kalnina" }, ids)).toBe("kalnina");
    expect(resolveParticipant({ name: "Daniels Siliņš", country: "LV" }, ids)).toEqual({
      n: "Daniels Siliņš",
      c: "LV",
    });
    expect(resolveParticipant({ name: "Anete Vītola", country: "LV", age: 17 }, ids)).toEqual({
      n: "Anete Vītola",
      c: "LV",
      age: 17,
    });
    expect(resolveParticipant({ tbd: true, label: "1. PF uzvarētājs" }, ids)).toEqual({
      n: "1. PF uzvarētājs",
      tbd: true,
    });
  });

  it("throws on an unknown fighter id", () => {
    expect(() => resolveParticipant({ fighterId: "nobody" }, ids)).toThrow(/unknown fighterId/);
  });

  it("every participant in the file resolves", () => {
    expect(() => load(EXPORT)).not.toThrow();
  });
});

describe("derived records (priorRecord + results, never stored)", () => {
  const d = demo(at(0));
  it.each(DEMO.fighters.map((f) => [f.id, f] as const))("%s", (id, f) => {
    const x = d.FX[id];
    const rec = [...f.priorRecord];
    const wm = { ...f.priorMethods };
    for (const e of DEMO.events)
      for (const b of e.bouts) {
        const side =
          "fighterId" in b.red && b.red.fighterId === id
            ? "red"
            : "fighterId" in b.blue && b.blue.fighterId === id
              ? "blue"
              : null;
        if (!side || !b.result) continue;
        if (b.result.winner === "draw") rec[2]++;
        else if (b.result.winner === side) {
          rec[0]++;
          wm[b.result.method]++;
        } else rec[1]++;
      }
    expect(x.rec).toEqual(rec);
    expect(x.wm).toEqual(wm);
    expect(x.rec).toEqual(FX.fighters[id].record);
    expect(wr(x)).toBe(FX.fighters[id].winPct);
    expect(koRate(x)).toBe(FX.fighters[id].koPct);
  });

  it("clubs sum their members", () => {
    for (const c of d.CLUBS) {
      expect(c.rec).toEqual(FX.clubs[c.id].record);
      expect(c.members.map((f) => f.id)).toEqual(FX.clubs[c.id].members);
    }
  });
});

describe("fixtures in demo-data.json", () => {
  const d = demo(new Date(FX.now));
  it("home lists", () => {
    const he = d.heroEvent()!;
    expect(he.id).toBe(FX.hero);
    expect(
      d
        .upcomingEvents()
        .filter((e) => e !== he)
        .slice(0, 3)
        .map((e) => e.id),
    ).toEqual(FX.upcoming);
    expect(d.latestResults().map(key)).toEqual(FX.latestResults);
    expect(d.topFighters().map((f) => ({ id: f.id, rec: f.rec.join("-"), wr: wr(f) }))).toEqual(
      FX.topFighters,
    );
    expect(d.topClubs().map((c) => ({ id: c.id, wr: wr(c), rec: c.rec.join("-") }))).toEqual(
      FX.topClubs,
    );
    expect(key(d.liveBout()!)).toBe(FX.liveBout);
  });

  it("team sort orders", () => {
    for (const [s, sorts] of Object.entries(FX.teamSort))
      for (const [sort, ids] of Object.entries(sorts))
        expect(d.teamsList(s as SportFilter, sort as TeamSort).map((c) => c.id)).toEqual(ids);
  });

  it("results count", () => {
    for (const [s, n] of Object.entries(FX.resultsCount))
      expect(d.resultsFeed(s as SportFilter)).toHaveLength(n);
  });
});

describe("date shift", () => {
  it("leaves the export day unchanged", () => {
    const e = load(EXPORT).events;
    expect(e.map((x) => x.date)).toEqual(DEMO.events.map((x) => x.date));
  });

  it.each([1, 40, 130, 400])("keeps every state %i days later", (days) => {
    const d = demo(at(days));
    expect(d.E.filter(d.isLive).map((e) => e.id)).toEqual([FX.liveEvent]);
    expect(d.heroEvent()!.id).toBe(FX.hero);
    expect(d.upcomingEvents().map((e) => e.id)).toEqual(
      demo(at(0))
        .upcomingEvents()
        .map((e) => e.id),
    );
    expect(d.eventsList("upcoming", "all").map((e) => e.id)).toEqual(
      demo(at(0))
        .eventsList("upcoming", "all")
        .map((e) => e.id),
    );
    expect(d.eventsList("past", "all").map((e) => e.id)).toEqual(
      demo(at(0))
        .eventsList("past", "all")
        .map((e) => e.id),
    );
    expect(d.latestResults().map(key)).toEqual(FX.latestResults);
    for (const e of d.E) {
      const orig = DEMO.events.find((x) => x.id === e.id)!;
      expect(dayDiff(orig.date, e.date)).toBe(days);
      // the Riga wall-clock start time survives summer/winter time changes
      expect(fmtTime(startOf(e))).toBe(orig.time);
    }
  });

  it("a live event is today in Riga, whatever the day", () => {
    const now = at(130); // April: summer time
    const d = demo(now);
    const live = d.EX[FX.liveEvent];
    const p = rigaParts(now),
      q = rigaParts(startOf(live));
    expect([q.year, q.month, q.day]).toEqual([p.year, p.month, p.day]);
  });
});

describe("stored judges' cards", () => {
  const d = demo(at(0));
  it("decisions add up to the totals in their text", () => {
    for (const e of d.E)
      e.bouts.forEach((bt, i) => {
        if (!bt.res || bt.res.m !== "DEC") return;
        const totals = [...bt.res.d.matchAll(/(\d+)-(\d+)/g)].map((m) => [+m[1], +m[2]]);
        const cards = d.scorecards(e, i)!;
        expect(cards).toHaveLength(3);
        cards.forEach((c, k) => expect(c.tot).toEqual(totals[k]));
      });
  });

  it("stoppages have no score for the round they ended in", () => {
    for (const e of d.E)
      e.bouts.forEach((bt, i) => {
        if (!bt.res || bt.res.m === "DEC") return;
        for (const c of d.scorecards(e, i)!) expect(c.rounds).toHaveLength(bt.res.rd - 1);
      });
  });

  it("every bout has three judges", () => {
    for (const e of d.E) e.bouts.forEach((_, i) => expect(d.judges(e, i)).toHaveLength(3));
  });
});
