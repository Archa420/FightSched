/**
 * Proves the database gives the public site exactly what the demo file gives it.
 * tests/fixtures/db-snapshot.json is public_snapshot() read as anon from a local database seeded
 * with `node scripts/seed-from-demo.mjs --date 2026-12-03`; refresh it with `pnpm db:snapshot`.
 */
import { describe, expect, it } from "vitest";
import snapshot from "@/tests/fixtures/db-snapshot.json";
import { load } from "@/lib/data/load";
import { clock, fromSnapshot, type DbSnapshot } from "@/lib/data/from-db";

const NOW = new Date("2026-12-03T12:00:00+02:00");
const file = load("2026-12-03");
const db = fromSnapshot(snapshot as unknown as DbSnapshot, NOW);

describe("database snapshot → the shapes the pages use", () => {
  it("has the same fighters, in the same order", () => {
    expect(db.fighters).toEqual(file.fighters);
  });

  it("has the same events, bouts, results, cards and divisions", () => {
    expect(db.events.map((e) => e.id)).toEqual(file.events.map((e) => e.id));
    for (const [i, e] of file.events.entries()) expect(db.events[i]).toEqual(e);
  });
});

describe("live clock", () => {
  it("shows a paused clock as stored", () => {
    expect(clock(97_000)).toBe("1:37");
    expect(clock(0)).toBe("0:00");
  });

  it("runs from the round start", () => {
    const s = structuredClone(snapshot) as unknown as DbSnapshot;
    const b = s.events.find((e) => e.slug === "rk26")!.bouts.find((x) => x.status === "live")!;
    b.clockMs = 0;
    b.roundStartedAt = new Date(NOW.getTime() - 65_000).toISOString();
    const live = fromSnapshot(s, NOW).events.find((e) => e.id === "rk26")!.bouts[b.position].live!;
    expect(live.t).toBe("1:05");
    expect(live.cards).toEqual([
      [10, 9],
      [10, 9],
      [9, 10],
    ]);
  });
});
