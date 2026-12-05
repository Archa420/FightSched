import Link from "next/link";
import type { BoutRef, Demo } from "@/lib/data";
import { evShort, method, resultLabel, roundTxt } from "@/lib/domain/format";
import { Flag } from "@/components/ui/Flag";
import type { Corner } from "@/lib/demo/types";

/**
 * Result card (the prototype's resultCard). Winner first, in ink with a 4px gold bar on the left;
 * loser in secondary text; method and round on the right. A draw marks neither side.
 * `top` adds the event line (home); Rezultāti groups by event and leaves it out.
 */
export function ResultCard({ d, x, top = true }: { d: Demo; x: BoutRef; top?: boolean }) {
  const { e, bt, i } = x;
  const r = bt.res!;
  const ws = r.win === "n" ? null : r.win;
  const A = ws === "b" ? bt.b : bt.r,
    B = ws === "b" ? bt.r : bt.b;
  const line = (c: Corner, cls: "w" | "l" | "") => (
    <span className={`rc-f ${cls}`}>
      <Flag c={d.who(c).c} />
      <span className="rc-n">{d.nm(c)}</span>
      {cls === "w" ? <span className="sr">(uzvarētājs)</span> : null}
    </span>
  );
  return (
    <Link className="rc" href={`/sacensibas/${e.id}/${i}`}>
      {top ? (
        <span className="rc-top">
          <span className="rc-ev">{e.n}</span>
          {d.isLive(e) ? (
            <span className="status live">
              <span className="dot" aria-hidden="true" />
              Šodien
            </span>
          ) : (
            <span className="status">{evShort(e)}</span>
          )}
        </span>
      ) : null}
      <span className="rc-body">
        <span className="rc-pair">
          <span className="label rc-lbl">{resultLabel(d, e, bt, i)}</span>
          {line(A, ws ? "w" : "")}
          {line(B, ws ? "l" : "")}
        </span>
        <span className="rc-m">
          <b>{method(r)}</b>
          <small>{roundTxt(r)}</small>
        </span>
      </span>
    </Link>
  );
}
