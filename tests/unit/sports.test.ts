import { describe, expect, it } from "vitest";
import { demo } from "@/lib/data";
import { sportCards } from "@/lib/domain/sport-cards";
import { SPORT_STYLE, photoCredits } from "@/lib/sports";
import { SPORTS } from "@/lib/data/labels";

const NOW = new Date("2026-12-03T12:00:00+02:00");

describe("sport config", () => {
  it("has one entry per sport, with a photo position for desktop and phone", () => {
    expect(SPORT_STYLE.map((s) => s.key).sort()).toEqual(Object.keys(SPORTS).sort());
    for (const s of SPORT_STYLE) {
      expect(s.name).toBe(SPORTS[s.key]);
      if (s.photo) {
        expect(s.photo.src).toMatch(/^\/img\/sports\/.+\.jpg$/);
        expect(s.photo.pos).toMatch(/%/);
        expect(s.photo.posPhone).toMatch(/%/);
      }
    }
  });

  it("credits every photo that has an author", () => {
    expect(photoCredits().map((c) => c.author)).toEqual([
      "U.S. Army",
      "Poi Beltran",
      "MartialArtsNomad.com",
    ]);
  });
});

describe("sport cards", () => {
  const d = demo(NOW);
  const cards = sportCards(d);

  it("counts upcoming events and fighters from the data", () => {
    for (const c of cards) {
      const up = d.upcomingEvents().filter((e) => e.sport === c.key);
      expect(c.upcoming).toBe(up.length);
      expect(c.fighters).toBe(d.F.filter((f) => f.sport === c.key).length);
    }
  });

  it("shows the next event: a live one first, its main bout or the tournament's size", () => {
    for (const c of cards) {
      const up = d.upcomingEvents().filter((e) => e.sport === c.key);
      const e = up.find(d.isLive) ?? up[0];
      if (!e) {
        expect(c.next).toBeNull();
        continue;
      }
      expect(c.next!.id).toBe(e.id);
      expect(c.next!.live).toBe(d.isLive(e));
      if (e.bracket) expect(c.next!.main).toMatch(/^Turnīrs, \d+ kategorij/);
      else expect(c.next!.main ?? "").toMatch(/ vs |^$/);
    }
  });

  it("gives the date as '31. decembris, 19:00'", () => {
    const c = cards.find((x) => x.next && !x.next.live)!;
    expect(c.next!.when).toMatch(/^\d{1,2}\. [a-zā-ž]+, \d{2}:\d{2}$/);
  });

  it("keeps a sport without upcoming events, with nothing to show", () => {
    const noKik = {
      ...d,
      upcomingEvents: () => d.upcomingEvents().filter((e) => e.sport !== "kik"),
    };
    const kik = sportCards(noKik).find((c) => c.key === "kik")!;
    expect(kik.next).toBeNull();
    expect(kik.upcoming).toBe(0);
    expect(kik.name).toBe("Kikbokss");
  });
});
