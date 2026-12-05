import Link from "next/link";
import type { Demo, Ev } from "@/lib/data";
import { SPORTS, isF, koRate, wr } from "@/lib/data";
import { boutTag, detail, evShort, matchupOf, statusOf, whenLine } from "@/lib/domain/format";
import type { Corner, Side } from "@/lib/demo/types";
import { Flag } from "@/components/ui/Flag";
import { PageHead } from "@/components/ui/PageHead";
import { Photo } from "@/components/ui/Photo";
import { Status } from "@/components/ui/Status";
import { TagLine } from "@/components/events/TagLine";
import { HistRow } from "@/components/fighters/HistRow";
import { BoutMid, ScoreAside, ScoreTable, hasScores } from "./BoutParts";

/** Bout header: a large bout row on ink. Result in an ink box under VS; the event as a badge link. */
export function BoutHeader({ d, e, i }: { d: Demo; e: Ev; i: number }) {
  const bt = e.bouts[i],
    r = bt.res,
    live = !!bt.live && d.isLive(e),
    m = matchupOf(d, bt);
  const side = (x: Corner, s: Side) => {
    const won = !!r && r.win === s,
      lost = !!r && r.win !== "n" && !won,
      o = d.who(x);
    return (
      <div className={`bh-side s-${s}${lost ? " lost" : ""}`}>
        <Photo
          src={isF(x) ? d.FX[x].photo : null}
          side={s === "r" ? "l" : "r"}
          tone="dark"
          className="bh-ph"
        />
        <div className="bh-txt">
          <span className="bh-n">
            <Flag c={o.c} />
            {isF(x) ? <Link href={`/cikstoni/${x}`}>{d.nm(x)}</Link> : <span>{d.nm(x)}</span>}
          </span>
          {isF(x) ? <b className="num bh-rec">{d.recOf(x)}</b> : null}
          {won ? <span className="win-tag">Uzvara</span> : null}
        </div>
      </div>
    );
  };
  const first = r ? (
    <b>{detail(r)}</b>
  ) : live ? (
    <b className="bh-live">
      <span className="dot" aria-hidden="true" />
      Notiek {bt.live!.rd}. raunds • {bt.live!.t}
    </b>
  ) : d.isLive(e) && bt.time ? (
    bt.time
  ) : (
    whenLine(e)
  );
  return (
    <PageHead
      className="bhead"
      back={{ href: `/sacensibas/${e.id}`, label: e.n }}
      image={e.image}
      top={
        <>
          <Link className="badge" href={`/sacensibas/${e.id}`}>
            {e.n}
          </Link>
          <span className="label">{SPORTS[e.sport]}</span>
          {r ? <span className="status">{evShort(e)}</span> : <Status s={statusOf(d, e)} />}
        </>
      }
      title={
        m ? (
          <>
            {m[0]} <span className="vs">vs</span> {m[1]}
          </>
        ) : (
          d.nm(bt.r) + " vs " + d.nm(bt.b)
        )
      }
      sub={
        <>
          <TagLine parts={[...boutTag(d, e, i), { text: bt.rounds }]} className="bh-tag" />
          <div className="bh-fs">
            {side(bt.r, "r")}
            <div className="bh-mid">
              <span className="bvs">vs</span>
              <BoutMid d={d} e={e} bt={bt} long />
            </div>
            {side(bt.b, "b")}
          </div>
        </>
      }
      lines={[
        first,
        <>
          {e.venue}, {e.city}
        </>,
      ]}
    />
  );
}

/** "Salīdzinājums" (the prototype's tape): only when both corners have profiles. */
export function TaleOfTape({ d, e, i }: { d: Demo; e: Ev; i: number }) {
  const bt = e.bouts[i];
  if (!isF(bt.r) || !isF(bt.b)) return null;
  const a = d.FX[bt.r],
    b = d.FX[bt.b];
  const rows: [string, string | number, string | number][] = [
    ["Rekords", a.rec.join("-"), b.rec.join("-")],
    ["Uzvaru %", wr(a) + "%", wr(b) + "%"],
    ["Uzvaras ar KO", koRate(a) + "%", koRate(b) + "%"],
    ["Vecums", a.age, b.age],
    ["Augums", a.h + " cm", b.h + " cm"],
    ["Roku vēziens", a.reach + " cm", b.reach + " cm"],
    ["Stāja", a.stance, b.stance],
    ["Klubs", a.club, b.club],
  ];
  return (
    <section className="sec" aria-labelledby="tape-t">
      <h2 className="sec-title" id="tape-t">
        Salīdzinājums
      </h2>
      <table className="tape">
        <thead>
          <tr>
            <th scope="col">{d.sur(bt.r)}</th>
            <th scope="col">
              <span className="sr">Rādītājs</span>
            </th>
            <th scope="col">{d.sur(bt.b)}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([l, x, y]) => (
            <tr key={l}>
              <td className="num">{x}</td>
              <th scope="row" className="label">
                {l}
              </th>
              <td className="num">{y}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** "Pēdējās cīņas": each corner's last four other finished bouts (the prototype's formCol). */
export function FormColumns({ d, e, i }: { d: Demo; e: Ev; i: number }) {
  const bt = e.bouts[i];
  const col = (x: Corner) => {
    const past = d.formOf(x, e);
    return (
      <div className="form-col">
        <h3 className="sub-title">{d.nm(x)}</h3>
        {past === null ? (
          <p className="empty">Nav datu</p>
        ) : past.length ? (
          <div className="hlist">
            {past.map((h) => (
              <HistRow key={`${h.e.id}-${h.i}`} d={d} x={h} />
            ))}
          </div>
        ) : (
          <p className="empty">Citu cīņu nav</p>
        )}
      </div>
    );
  };
  return (
    <section className="sec" aria-labelledby="form-t">
      <h2 className="sec-title" id="form-t">
        Pēdējās cīņas
      </h2>
      <div className="two">
        {col(bt.r)}
        {col(bt.b)}
      </div>
    </section>
  );
}

export function BoutScores({ d, e, i }: { d: Demo; e: Ev; i: number }) {
  const bt = e.bouts[i],
    scored = hasScores(d, e, bt);
  return (
    <section className="sec" aria-labelledby="score-t">
      <div className="sec-head">
        <h2 className="sec-title" id="score-t">
          {scored ? "Tiesnešu punkti" : "Tiesneši"}
        </h2>
        {scored ? <ScoreAside d={d} bt={bt} /> : null}
      </div>
      <ScoreTable d={d} e={e} i={i} />
    </section>
  );
}
