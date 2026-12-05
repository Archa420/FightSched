import Link from "next/link";
import type { Demo, Ev } from "@/lib/data";
import { SPORTS } from "@/lib/data";
import { dayTime, matchupOf, statusOf, tournamentSummary } from "@/lib/domain/format";
import { DateBlock } from "@/components/ui/Bits";
import { FavStar } from "@/components/ui/Fav";
import { Status } from "@/components/ui/Status";

/** Main bout ("Galvenā cīņa: X vs Y") or the tournament summary (the prototype's eventCard). */
function Main({ d, e }: { d: Demo; e: Ev }) {
  if (e.bracket)
    return (
      <span className="ev-main">
        <small className="label">Turnīrs</small>
        <b>{tournamentSummary(e)}</b>
      </span>
    );
  const m = matchupOf(d, e.bouts[0]);
  return (
    <span className="ev-main">
      <small className="label">Galvenā cīņa</small>
      <b>
        {m ? (
          <>
            {m[0]} <span className="vs">vs</span> {m[1]}
          </>
        ) : null}
      </b>
    </span>
  );
}

/**
 * Event as a row (Sacensības, Favorīti) or a card (home carousel). Same content in both:
 * date block, name, weekday and time, venue, main bout or tournament summary, sport, status, star.
 */
export function EventCard({ d, e, layout = "row" }: { d: Demo; e: Ev; layout?: "row" | "card" }) {
  return (
    <div className={`ev ev-${layout}`}>
      <Link className="ev-a" href={`/sacensibas/${e.id}`}>
        <DateBlock e={e} />
        <span className="ev-txt">
          <b className="ev-name">{e.n}</b>
          <small>{dayTime(e)}</small>
          <small>
            {e.venue}, {e.city}
          </small>
        </span>
        <Main d={d} e={e} />
        <span className="ev-st">
          <span className="label">{SPORTS[e.sport]}</span>
          <Status s={statusOf(d, e)} />
        </span>
      </Link>
      <FavStar k="e" id={e.id} label={e.n} />
    </div>
  );
}
