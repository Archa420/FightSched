import Link from "next/link";
import type { Demo, Ev } from "@/lib/data";
import { COUNTRY, nRounds } from "@/lib/data";
import { evShort, method, roundTxt } from "@/lib/domain/format";
import type { Corner, RawBout, Side } from "@/lib/demo/types";
import { Flag } from "@/components/ui/Flag";

/** The middle of a bout: result (method + round/time), live round + clock, or schedule. */
export function BoutMid({
  d,
  e,
  bt,
  long = false,
}: {
  d: Demo;
  e: Ev;
  bt: RawBout;
  long?: boolean;
}) {
  const r = bt.res;
  if (r)
    return (
      <span className="mid res dark">
        <b>{method(r)}</b>
        <small>{roundTxt(r)}</small>
      </span>
    );
  if (bt.live && d.isLive(e))
    return (
      <span className="mid on">
        <b>
          <span className="dot" aria-hidden="true" />
          {bt.live.rd}. raunds
        </b>
        <small className="num">{bt.live.t}</small>
      </span>
    );
  return (
    <span className="mid">
      {long ? <b>{d.isLive(e) && bt.time ? bt.time : evShort(e)}</b> : null}
      <small>{bt.rounds}</small>
    </span>
  );
}

/** The prototype's vsBox: two sides with record, club/country and the "Uzvara" tag. */
export function VsBox({ d, e, bt, links }: { d: Demo; e: Ev; bt: RawBout; links: boolean }) {
  const r = bt.res;
  const side = (x: Corner, s: Side) => {
    const o = d.who(x),
      won = !!r && r.win === s,
      lost = !!r && r.win !== "n" && r.win !== s;
    const isProfile = typeof x === "string";
    const name = links && isProfile ? <Link href={`/cikstoni/${x}`}>{d.nm(x)}</Link> : d.nm(x);
    const meta = d.isTbd(x) ? "" : isProfile ? d.FX[x].club : (o.c && COUNTRY[o.c]) || "";
    return (
      <div className={`vs-side ${s}${lost ? " lost" : ""}`}>
        <div className="vs-name">
          <Flag c={o.c} />
          <span>{name}</span>
        </div>
        <div className="vs-rec num">{d.recOf(x) || " "}</div>
        <div className="vs-meta">{meta || " "}</div>
        {won ? <div className="win-tag">Uzvara</div> : null}
      </div>
    );
  };
  return (
    <div className="vs-box">
      {side(bt.r, "r")}
      <BoutMid d={d} e={e} bt={bt} long />
      {side(bt.b, "b")}
    </div>
  );
}

/** "K. Kask – D. Siliņš" beside the scorecard title. */
export function ScoreAside({ d, bt }: { d: Demo; bt: RawBout }) {
  if (d.isTbd(bt.r) || d.isTbd(bt.b)) return null;
  return (
    <span className="aside">
      {d.shortName(bt.r)} – {d.shortName(bt.b)}
    </span>
  );
}

/** Whether the bout has scores to show (finished or live), as in the prototype. */
export const hasScores = (d: Demo, e: Ev, bt: RawBout) => !!bt.res || (!!bt.live && d.isLive(e));

/**
 * "Tiesnešu punkti" (the prototype's scoreTable). Ink header row, one column per round, bold totals
 * with the leader's short name. Live round: gold dot + "notiek". Stoppage round: the method.
 * Upcoming bouts list the three judges instead.
 */
export function ScoreTable({ d, e, i }: { d: Demo; e: Ev; i: number }) {
  const bt = e.bouts[i],
    n = nRounds(bt),
    judges = d.judges(e, i),
    A = d.shortName(bt.r),
    B = d.shortName(bt.b);
  type Row = { j: string; tot: [number, number] | null; cells: React.ReactNode[] };
  let rows: Row[];
  if (bt.live && d.isLive(e)) {
    const live = bt.live;
    rows = judges.map((j, ji) => {
      const q = live.cards[ji];
      return {
        j,
        tot: q,
        cells: Array.from({ length: n }, (_, x) =>
          x < live.rd - 1 ? (
            `${q[0]}–${q[1]}`
          ) : x === live.rd - 1 ? (
            <span className="notiek">
              <span className="dot" aria-hidden="true" />
              notiek
            </span>
          ) : (
            "–"
          ),
        ),
      };
    });
  } else if (bt.res) {
    const res = bt.res,
      stop = res.m !== "DEC";
    rows = d.scorecards(e, i)!.map((c) => ({
      j: c.j,
      tot: c.rounds.length ? c.tot : null,
      cells: Array.from({ length: n }, (_, x) =>
        c.rounds[x] ? (
          `${c.rounds[x][0]}–${c.rounds[x][1]}`
        ) : stop && x === res.rd - 1 ? (
          <b className="stop">{method(res)}</b>
        ) : (
          "–"
        ),
      ),
    }));
  } else
    return (
      <dl className="facts three">
        {judges.map((j, x) => (
          <div key={j}>
            <dt className="label">{x + 1}. tiesnesis</dt>
            <dd>{j}</dd>
          </div>
        ))}
      </dl>
    );
  return (
    <div className="score-wrap">
      <table className="score">
        <thead>
          <tr>
            <th scope="col">Tiesnesis</th>
            {Array.from({ length: n }, (_, x) => (
              <th scope="col" key={x}>
                {x + 1}. r.
              </th>
            ))}
            <th scope="col">Kopā</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.j}>
              <th scope="row">
                <span className="jn-f">{r.j}</span>
                <span className="jn-s">{d.shortName({ n: r.j })}</span>
              </th>
              {r.cells.map((c, k) => (
                <td key={k} className="num">
                  {c}
                </td>
              ))}
              <td className="tot num">
                {r.tot ? (
                  <>
                    <b>
                      {r.tot[0]}–{r.tot[1]}
                    </b>
                    <small>{r.tot[0] === r.tot[1] ? "vienādi" : r.tot[0] > r.tot[1] ? A : B}</small>
                  </>
                ) : (
                  "–"
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
