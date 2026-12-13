/**
 * Latvian formatting helpers, ported from docs/prototype/cinu-kalendars.html.
 * All calendar maths happens in Europe/Riga, whatever the server or browser time zone is.
 */

export const TZ = "Europe/Riga";

export const MONTHS_SHORT = [
  "janv",
  "febr",
  "marts",
  "apr",
  "maijs",
  "jūn",
  "jūl",
  "aug",
  "sept",
  "okt",
  "nov",
  "dec",
] as const;

export const MONTHS_FULL = [
  "janvāris",
  "februāris",
  "marts",
  "aprīlis",
  "maijs",
  "jūnijs",
  "jūlijs",
  "augusts",
  "septembris",
  "oktobris",
  "novembris",
  "decembris",
] as const;

export const WEEKDAYS = [
  "svētdiena",
  "pirmdiena",
  "otrdiena",
  "trešdiena",
  "ceturtdiena",
  "piektdiena",
  "sestdiena",
] as const;

/** Latvian singular/plural: 1, 21, 31… take the singular; 11 takes the plural. */
export const plural = (n: number, one: string, many: string): string =>
  n % 10 === 1 && n % 100 !== 11 ? one : many;

export const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export type RigaParts = {
  year: number;
  /** 0–11 */
  month: number;
  day: number;
  /** 0 = Sunday */
  weekday: number;
  hour: number;
  minute: number;
};

const partsFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
});

export function rigaParts(date: Date): RigaParts {
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(partsFormat.formatToParts(date).find((p) => p.type === type)?.value);
  const year = get("year");
  const month = get("month") - 1;
  const day = get("day");
  return {
    year,
    month,
    day,
    weekday: new Date(Date.UTC(year, month, day)).getUTCDay(),
    hour: get("hour"),
    minute: get("minute"),
  };
}

/** Calendar day number in Riga, for comparing dates regardless of time of day. */
function rigaDayNumber(date: Date): number {
  const p = rigaParts(date);
  return Math.round(Date.UTC(p.year, p.month, p.day) / 864e5);
}

/** Whole calendar days from `now` to `date` in Riga (0 = same day, negative = past). */
export const daysUntil = (date: Date, now: Date): number =>
  rigaDayNumber(date) - rigaDayNumber(now);

const pad2 = (n: number) => String(n).padStart(2, "0");

/** "19:00" */
export function fmtTime(date: Date): string {
  const p = rigaParts(date);
  return `${pad2(p.hour)}:${pad2(p.minute)}`;
}

/** "Sestdiena, 12. decembris • 19:00" */
export function whenLine(date: Date): string {
  const p = rigaParts(date);
  return `${cap(WEEKDAYS[p.weekday])}, ${p.day}. ${MONTHS_FULL[p.month]} • ${fmtTime(date)}`;
}

/** "12. decembris", with the year appended when it differs from `now`'s year. */
export function fmtDate(date: Date, now: Date): string {
  const p = rigaParts(date);
  const year = p.year !== rigaParts(now).year ? ` ${p.year}` : "";
  return `${p.day}. ${MONTHS_FULL[p.month]}${year}`;
}

/** "12. dec." — no dot after the unabbreviated "marts" and "maijs". */
export function fmtShort(date: Date): string {
  const p = rigaParts(date);
  const m = MONTHS_SHORT[p.month];
  return `${p.day}. ${m}${m === "marts" || m === "maijs" ? "" : "."}`;
}

/** Month heading for grouped lists: "Decembris 2026". */
export function monthLabel(date: Date): string {
  const p = rigaParts(date);
  return `${cap(MONTHS_FULL[p.month])} ${p.year}`;
}

/** "šodien", "rīt", "vakar", "pēc 5 dienām", "pirms 21 dienas". */
export function relDays(date: Date, now: Date): string {
  const n = daysUntil(date, now);
  if (n === 0) return "šodien";
  if (n === 1) return "rīt";
  if (n === -1) return "vakar";
  return n > 0
    ? `pēc ${n} ${plural(n, "dienas", "dienām")}`
    : `pirms ${-n} ${plural(-n, "dienas", "dienām")}`;
}

export type Countdown = { days: number; hours: number; minutes: number; seconds: number };

export function countdown(target: Date, now: Date): Countdown {
  let s = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000));
  const days = Math.floor(s / 86400);
  s %= 86400;
  const hours = Math.floor(s / 3600);
  s %= 3600;
  const minutes = Math.floor(s / 60);
  return { days, hours, minutes, seconds: s % 60 };
}

/** URL slug from a Latvian/Baltic name: "Mārtiņš Ozols" → "martins-ozols". */
export const slugify = (text: string): string =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/*
 * Age. Never stored: always computed from the birth date when shown. The database has the same
 * two functions (private.age_on, private.sport_age); tests/unit/lv.test.ts and
 * supabase/tests/004_coach_registrations.sql check the same cases.
 */

/** "2008-02-29" → its parts. Birth dates are calendar dates, not moments, so no time zone. */
function dateParts(iso: string): { year: number; month: number; day: number } {
  const [year, month, day] = iso.split("-").map(Number);
  return { year, month: month - 1, day };
}

/**
 * Age in whole years on the Riga calendar day of `on`. Someone born on 29 February turns a year
 * older on 1 March in a common year, as Postgres age() counts it.
 */
export function ageOn(birthDate: string, on: Date): number {
  const b = dateParts(birthDate);
  const t = rigaParts(on);
  const hadBirthday = t.month > b.month || (t.month === b.month && t.day >= b.day);
  return t.year - b.year - (hadBirthday ? 0 : 1);
}

/** Sport age for age groups: the event's year in Riga minus the birth year. */
export function sportAge(birthDate: string, eventDate: Date): number {
  return rigaParts(eventDate).year - dateParts(birthDate).year;
}

/** A Riga wall time ("2027-03-28", "19:00") as a moment. Handles summer time. */
export function rigaToDate(date: string, time: string): Date {
  const { year, month, day } = dateParts(date);
  const [h, min] = time.split(":").map(Number);
  const wall = Date.UTC(year, month, day, h, min);
  let guess = wall - 2 * 3600e3;
  for (let i = 0; i < 3; i++) {
    const p = rigaParts(new Date(guess));
    guess += wall - Date.UTC(p.year, p.month, p.day, p.hour, p.minute);
  }
  return new Date(guess);
}

/** A moment as Riga date and time inputs: { date: "2027-03-28", time: "19:00" }. */
export function rigaInputs(at: Date): { date: string; time: string } {
  const p = rigaParts(at);
  return {
    date: `${p.year}-${pad2(p.month + 1)}-${pad2(p.day)}`,
    time: `${pad2(p.hour)}:${pad2(p.minute)}`,
  };
}
