/**
 * Latvian labels, ported 1:1 from the prototype's helpers (method, roundTxt, detail, wName,
 * boutTag, statusOf, whenLine…). They return text or small data objects, never HTML.
 */
import type { Demo, Ev } from "@/lib/data";
import { SPORTS, STAGE, startOf, timeOf } from "@/lib/data";
import type { RawBout, Result } from "@/lib/demo/types";
import { MONTHS_FULL, MONTHS_SHORT, WEEKDAYS, cap, fmtDate, fmtShort, plural, relDays } from "./lv";

export const method = (r: Result): string =>
  r.win === "n"
    ? "Neizšķirts"
    : r.m === "KO"
      ? /^TKO/.test(r.d)
        ? "TKO"
        : "KO"
      : r.m === "SUB"
        ? "Padošanās"
        : /^Dalīts/.test(r.d)
          ? "Dalīts lēmums"
          : "Lēmums";

export const roundTxt = (r: Result): string =>
  r.m === "DEC" ? `${r.rd} raundi` : `${r.rd}. raunds, ${r.t}`;

export const detail = (r: Result): string =>
  r.m === "DEC" ? r.d : `${r.d}, ${r.rd}. raunds, ${r.t}`;

/** The history row's "how" line. */
export const howLine = (r: Result): string =>
  r.m === "DEC" ? r.d.replace(/\s*\(.*\)$/, "") : `${r.d}, ${r.rd}. raunds`;

export const wName = (w: string): string =>
  w
    .replace(/^Pusvidējā/, "Pusvidējais svars")
    .replace(/^Vidējā/, "Vidējais svars")
    .replace(/^Vieglā/, "Vieglais svars")
    .replace(/^Smagā/, "Smagais svars")
    .replace(/^Salmu, sievietes/, "Sieviešu salmu svars")
    .replace(/^(.+ kg), sievietes$/, "Sievietes, $1");

/** Calendar parts of an event's YYYY-MM-DD date (the prototype's d8). */
const parts = (date: string) => {
  const [y, m, d] = date.split("-").map(Number);
  return { y, m: m - 1, d, wd: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
};

/** "Sestdiena, 12. decembris • 19:00" */
export const whenLine = (e: Ev): string => {
  const p = parts(e.date);
  return `${cap(WEEKDAYS[p.wd])}, ${p.d}. ${MONTHS_FULL[p.m]} • ${timeOf(e)}`;
};
/** "12. decembris, 19:00" (sport cards) */
export const dateTime = (e: Ev): string => {
  const p = parts(e.date);
  return `${p.d}. ${MONTHS_FULL[p.m]}, ${timeOf(e)}`;
};
/** "Sestdiena, 12. decembris, 19:00" (main bout block) */
export const whenFull = (e: Ev): string => `${cap(WEEKDAYS[parts(e.date).wd])}, ${dateTime(e)}`;
/** "Sestdiena, 19:00" (agenda rows) */
export const dayTime = (e: Ev): string => `${cap(WEEKDAYS[parts(e.date).wd])}, ${timeOf(e)}`;
/** Date block: day number and short month. */
export const dateBlock = (e: Ev) => {
  const p = parts(e.date);
  return { day: p.d, month: MONTHS_SHORT[p.m] };
};
export const monthGroup = (e: Ev): string => {
  const p = parts(e.date);
  return `${cap(MONTHS_FULL[p.m])} ${p.y}`;
};
export const evShort = (e: Ev): string => fmtShort(startOf(e));
export const evDate = (e: Ev, now: Date): string => fmtDate(startOf(e), now);

export type Status = { live: true; text: "Tiešraide" } | { live: false; text: string };

/** The prototype's statusOf(e): live, else "pēc 9 dienām" for upcoming, else the short date. */
export const statusOf = (d: Demo, e: Ev): Status =>
  d.isLive(e)
    ? { live: true, text: "Tiešraide" }
    : { live: false, text: d.upcoming(e) ? relDays(startOf(e), d.now) : fmtShort(startOf(e)) };

/** Bout tag parts. `gold` marks the title, which the prototype highlighted. */
export type TagPart = { text: string; title?: boolean };

export const boutTag = (d: Demo, e: Ev, i: number): TagPart[] => {
  const bt = e.bouts[i];
  if (e.bracket) return [{ text: STAGE[bt.stage!] }, { text: d.divLabel(e, bt.div) }];
  return [
    i === 0 ? { text: "Galvenā cīņa" } : null,
    bt.title ? { text: bt.title, title: true } : null,
    bt.note ? { text: bt.note } : null,
    { text: wName(bt.w) },
  ].filter((x): x is TagPart => !!x);
};
export const tagText = (t: TagPart[]): string => t.map((x) => x.text).join(" • ");

/** Short label above a result: stage and division, "Galvenā cīņa", or the weight. */
export const resultLabel = (d: Demo, e: Ev, bt: RawBout, i: number): string =>
  bt.div
    ? `${STAGE[bt.stage!]} • ${d.divLabel(e, bt.div)}`
    : i === 0
      ? "Galvenā cīņa"
      : wName(bt.w);

/** [left surname, right surname], or null when either corner is undecided (boutTitle). */
export const matchupOf = (d: Demo, bt: RawBout): [string, string] | null =>
  d.isTbd(bt.r) || d.isTbd(bt.b) ? null : [d.sur(bt.r), d.sur(bt.b)];
export const boutTitleText = (d: Demo, e: Ev, i: number): string => {
  const bt = e.bouts[i],
    m = matchupOf(d, bt);
  return m ? `${m[0]} vs ${m[1]}` : STAGE[bt.stage!] || "Cīņa";
};

export const sportName = (s: keyof typeof SPORTS) => SPORTS[s];

/** "19 kategorijas • 3 vecuma grupas" for tournaments. */
export const tournamentSummary = (e: Ev): string => {
  const nd = e.divs ? e.divs.length : 0,
    na = e.divs ? new Set(e.divs.map((x) => x.a)).size : 0;
  return `${nd} ${plural(nd, "kategorija", "kategorijas")} • ${na} ${plural(na, "vecuma grupa", "vecuma grupas")}`;
};

export const fighterCount = (n: number) => `${n} ${plural(n, "cīkstonis", "cīkstoņi")}`;
export const boutCount = (n: number) => `${n} ${plural(n, "cīņa", "cīņas")}`;
export { plural };
