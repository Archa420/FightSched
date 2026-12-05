/**
 * Riga calendar helpers for the demo adapter. The prototype used the browser's local time;
 * the app always uses Europe/Riga (README), which gives the same answers for visitors in Latvia.
 */
import { rigaParts } from "@/lib/domain/lv";

const pad2 = (n: number) => String(n).padStart(2, "0");

/** "2026-12-03": the Riga calendar day of `now`. */
export function rigaDay(now: Date): string {
  const p = rigaParts(now);
  return `${p.year}-${pad2(p.month + 1)}-${pad2(p.day)}`;
}

/** Whole days from Riga's today to the calendar day `date` (YYYY-MM-DD). The prototype's daysTo. */
export function daysTo(date: string, now: Date): number {
  const [y, m, d] = date.split("-").map(Number);
  const [ty, tm, td] = rigaDay(now).split("-").map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(ty, tm - 1, td)) / 864e5);
}

/** The instant when the Riga wall clock shows `date` at `hhmm`. */
export function rigaInstant(date: string, hhmm: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = hhmm.split(":").map(Number);
  const wall = Date.UTC(y, m - 1, d, hh, mm);
  // Riga is UTC+2 or UTC+3. Start from +2 and correct once with the real offset.
  let t = wall - 2 * 3600e3;
  for (let k = 0; k < 2; k++) {
    const p = rigaParts(new Date(t));
    const shown = Date.UTC(p.year, p.month, p.day, p.hour, p.minute);
    t += wall - shown;
  }
  return new Date(t);
}
