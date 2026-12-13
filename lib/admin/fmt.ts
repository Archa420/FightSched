import { ageOn, fmtShort, fmtTime, rigaParts, sportAge } from "@/lib/domain/lv";

/** "12. dec. 2026 • 19:00" in Riga. */
export const when = (iso: string): string => {
  const d = new Date(iso);
  return `${fmtShort(d)} ${rigaParts(d).year} • ${fmtTime(d)}`;
};

/** "70,3 kg" */
export const kg = (n: number | null | undefined): string =>
  n == null ? "svars nav norādīts" : `${String(Number(n)).replace(".", ",")} kg`;

/** "17 g." or, against an event, "17 g. (sporta vecums 18)". Computed every time, never stored. */
export function ageText(birthDate: string | null, now: Date, eventAt?: string): string {
  if (!birthDate) return "";
  const age = ageOn(birthDate, now);
  if (!eventAt) return `${age} g.`;
  const sa = sportAge(birthDate, new Date(eventAt));
  return sa === age ? `${age} g.` : `${age} g. (sporta vecums ${sa})`;
}

export const GENDER = { M: "Vīrietis", S: "Sieviete" } as const;
export const CORNER = { red: "sarkanais stūris", blue: "zilais stūris" } as const;

export const EVENT_STATUS = {
  draft: "Melnraksts",
  published: "Publicēts",
  live: "Notiek",
  finished: "Noslēdzies",
  cancelled: "Atcelts",
} as const;

/** For the form's select: what each status means. */
export const EVENT_STATUS_LONG = {
  draft: "Melnraksts (nav publisks)",
  published: "Publicēts, pieņem pieteikumus",
  live: "Notiek",
  finished: "Noslēdzies",
  cancelled: "Atcelts",
} as const;
