import Link from "next/link";
import type { Demo, Hist } from "@/lib/data";
import { outOf } from "@/lib/data";
import { evShort, howLine } from "@/lib/domain/format";

const OUT = { U: "Uzvara", Z: "Zaudējums", N: "Neizšķirts" } as const;

/**
 * One past bout (the prototype's histRow): outcome square (U ink-on-gold, Z ink, N grey),
 * opponent, how it ended, the event, the date. `lead` puts the club member's name first.
 */
export function HistRow({ d, x, lead }: { d: Demo; x: Hist; lead?: string }) {
  const o = outOf(x);
  return (
    <Link className="hrow" href={`/sacensibas/${x.e.id}/${x.i}`}>
      <span className={`out out-${o}`} title={OUT[o]}>
        <span aria-hidden="true">{o}</span>
        <span className="sr">{OUT[o]}</span>
      </span>
      <span className="hrow-main">
        <b className="hrow-n">
          {lead ? (
            <>
              {lead} <span className="vs">vs</span>{" "}
            </>
          ) : null}
          {d.nm(x.op)}
        </b>
        <small>{howLine(x.bt.res!)}</small>
        <small>{x.e.n}</small>
      </span>
      <span className="hrow-d">{evShort(x.e)}</span>
    </Link>
  );
}
