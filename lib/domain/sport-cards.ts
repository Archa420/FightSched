import type { Demo } from "@/lib/data";
import { SPORT_STYLE, type SportStyle } from "@/lib/sports";
import { dateTime, matchupOf, plural } from "./format";

/** What one sport card on the home page shows. Prepared on the server from the data. */
export type SportCard = SportStyle & {
  /** The next event of this sport (a live one counts), or null. */
  next: {
    id: string;
    name: string;
    live: boolean;
    /** "31. decembris, 19:00" */
    when: string;
    /** "Kalniņa vs Tamm", "Turnīrs, 19 kategorijas", or null when the main bout is undecided. */
    main: string | null;
  } | null;
  /** Upcoming events (today's included) and fighters of this sport. */
  upcoming: number;
  fighters: number;
};

export function sportCards(d: Demo): SportCard[] {
  const up = d.upcomingEvents();
  return SPORT_STYLE.map((s) => {
    const mine = up.filter((e) => e.sport === s.key);
    const e = mine.find(d.isLive) ?? mine[0];
    let main: string | null = null;
    if (e?.bracket) {
      const n = e.divs?.length ?? 0;
      main = `Turnīrs, ${n} ${plural(n, "kategorija", "kategorijas")}`;
    } else if (e?.bouts[0]) {
      const m = matchupOf(d, e.bouts[0]);
      main = m ? `${m[0]} vs ${m[1]}` : null;
    }
    return {
      ...s,
      next: e ? { id: e.id, name: e.n, live: d.isLive(e), when: dateTime(e), main } : null,
      upcoming: mine.length,
      fighters: d.F.filter((f) => f.sport === s.key).length,
    };
  });
}
