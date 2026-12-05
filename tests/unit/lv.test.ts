import { describe, expect, it } from "vitest";
import {
  countdown,
  daysUntil,
  fmtDate,
  fmtShort,
  monthLabel,
  plural,
  relDays,
  slugify,
  whenLine,
} from "@/lib/domain/lv";

describe("plural", () => {
  it.each([
    [1, "diena"],
    [21, "diena"],
    [101, "diena"],
    [11, "dienas"],
    [2, "dienas"],
    [0, "dienas"],
    [111, "dienas"],
  ])("%i → %s", (n, expected) => {
    expect(plural(n, "diena", "dienas")).toBe(expected);
  });
});

describe("whenLine (Europe/Riga)", () => {
  it("formats a winter evening (UTC+2)", () => {
    expect(whenLine(new Date("2026-12-12T17:00:00Z"))).toBe("Sestdiena, 12. decembris • 19:00");
  });

  it("formats a summer evening (UTC+3)", () => {
    expect(whenLine(new Date("2026-07-01T16:00:00Z"))).toBe("Trešdiena, 1. jūlijs • 19:00");
  });

  it("rolls over to the next Riga day after midnight", () => {
    expect(whenLine(new Date("2026-12-12T22:30:00Z"))).toBe("Svētdiena, 13. decembris • 00:30");
  });
});

describe("short and long dates", () => {
  const now = new Date("2026-12-02T10:00:00Z");

  it("abbreviates months with a dot except marts and maijs", () => {
    expect(fmtShort(new Date("2026-12-12T17:00:00Z"))).toBe("12. dec.");
    expect(fmtShort(new Date("2027-03-05T17:00:00Z"))).toBe("5. marts");
    expect(fmtShort(new Date("2027-05-05T17:00:00Z"))).toBe("5. maijs");
  });

  it("adds the year only when it differs from now", () => {
    expect(fmtDate(new Date("2026-12-12T17:00:00Z"), now)).toBe("12. decembris");
    expect(fmtDate(new Date("2027-01-24T16:00:00Z"), now)).toBe("24. janvāris 2027");
  });

  it("builds month group headings", () => {
    expect(monthLabel(new Date("2027-02-21T15:00:00Z"))).toBe("Februāris 2027");
  });
});

describe("relDays", () => {
  const now = new Date("2026-12-02T10:00:00Z");

  it.each([
    ["2026-12-02T20:00:00Z", "šodien"],
    ["2026-12-03T08:00:00Z", "rīt"],
    ["2026-12-01T08:00:00Z", "vakar"],
    ["2026-12-12T17:00:00Z", "pēc 10 dienām"],
    ["2026-12-23T17:00:00Z", "pēc 21 dienas"],
    ["2026-11-11T17:00:00Z", "pirms 21 dienas"],
  ])("%s → %s", (iso, expected) => {
    expect(relDays(new Date(iso), now)).toBe(expected);
  });

  it("compares Riga calendar days, not 24h windows", () => {
    // 23:30 Riga on 2 Dec vs 00:30 Riga on 3 Dec is one day apart.
    expect(daysUntil(new Date("2026-12-02T22:30:00Z"), new Date("2026-12-02T21:30:00Z"))).toBe(1);
  });
});

describe("countdown", () => {
  it("splits the remaining time and never goes negative", () => {
    const now = new Date("2026-12-10T16:58:30Z");
    expect(countdown(new Date("2026-12-12T17:00:00Z"), now)).toEqual({
      days: 2,
      hours: 0,
      minutes: 1,
      seconds: 30,
    });
    expect(countdown(new Date("2026-12-01T00:00:00Z"), now).days).toBe(0);
  });
});

describe("slugify", () => {
  it("strips Baltic diacritics", () => {
    expect(slugify("Mārtiņš Ozols")).toBe("martins-ozols");
    expect(slugify("Tērauds MMA")).toBe("terauds-mma");
    expect(slugify("Karl Põder")).toBe("karl-poder");
  });
});
