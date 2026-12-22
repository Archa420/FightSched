import Image from "next/image";
import type { Demo, Ev } from "@/lib/data";
import { COUNTRY, SPORTS, STAGE, startOf } from "@/lib/data";
import { boutTag, method, roundTxt, statusOf, whenLine } from "@/lib/domain/format";
import type { Corner, Side } from "@/lib/demo/types";
import { BackLink, Name } from "@/components/ui/Bits";
import { Countdown } from "@/components/ui/Countdown";
import { SaveButton } from "@/components/ui/Fav";
import { Flag } from "@/components/ui/Flag";
import { Icon } from "@/components/ui/Icon";
import { Photo } from "@/components/ui/Photo";
import { Status } from "@/components/ui/Status";
import { OpenBout } from "@/components/bout/BoutDialog";
import { BoutMid } from "@/components/bout/BoutParts";
import { sportStyle } from "@/lib/sports";
import { TagLine } from "./TagLine";

/**
 * The picture for an event: its own image if it has one, else its sport's photo (black and white,
 * standing for the sport only). Null when there is neither.
 */
export function eventPicture(e: Ev): { src: string; sport: boolean; pos?: string } | null {
  if (e.image) return { src: e.image, sport: false };
  const p = sportStyle(e.sport)?.photo;
  return p ? { src: p.src, sport: true, pos: p.pos } : null;
}

/** Ink event header; the event's picture fills its right third (a band above the title on phones). */
export function EventHeader({ d, e }: { d: Demo; e: Ev }) {
  const soon = d.upcoming(e) && !d.isLive(e);
  const pic = eventPicture(e);
  const extra = [e.org, e.tickets && d.upcoming(e) ? `Biļetes ${e.tickets}` : ""]
    .filter(Boolean)
    .join(" • ");
  return (
    <header className={`ehead dark${pic ? " has-pic" : ""}`} id="ev-head">
      {pic ? (
        <span className={`ehead-pic${pic.sport ? " sport" : ""}`} aria-hidden="true">
          {pic.sport ? (
            <Image
              src={pic.src}
              alt=""
              fill
              sizes="(max-width: 760px) 100vw, 34vw"
              loading="eager"
              style={{ objectPosition: pic.pos }}
            />
          ) : (
            // The event's own image may live elsewhere (uploaded later): a plain img.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={pic.src} alt="" />
          )}
        </span>
      ) : null}
      <div className="wrap ehead-in">
        <BackLink href="/sacensibas" label="Sacensības" />
        <div className="ehead-top">
          <span className="badge">{e.bracket ? "Turnīrs" : "Cīņu vakars"}</span>
          <span className="label">{SPORTS[e.sport]}</span>
          {soon ? null : <Status s={statusOf(d, e)} />}
        </div>
        <h1 className="ehead-t">{e.n}</h1>
        <div className="ehead-lines">
          <span>{whenLine(e)}</span>
          <span>
            {e.venue}, {e.city}
          </span>
          <span className="muted-d">{extra}</span>
        </div>
        {soon ? (
          <Countdown at={startOf(e).getTime()} now={d.now.getTime()} className="ehead-count" />
        ) : null}
        <div className="ehead-cta">
          <SaveButton k="e" id={e.id} variant="gold" />
        </div>
      </div>
    </header>
  );
}

const photoOf = (d: Demo, x: Corner) => (typeof x === "string" ? d.FX[x].photo : null);

/**
 * Fight-night bout row: photos left and right (mirrored), weight/title line above the names,
 * the record where UFC shows the ranking, big names with "VS", the expand icon, and a white info
 * strip with flags and countries. The whole row opens the scorecard popup.
 */
export function BoutRow({ d, e, i }: { d: Demo; e: Ev; i: number }) {
  const bt = e.bouts[i];
  const r = bt.res;
  const main = i === 0 && !e.bracket;
  const lost = (s: Side) => !!r && r.win !== "n" && r.win !== s;
  const won = (s: Side) => !!r && r.win === s;
  const side = (x: Corner, s: Side) => (
    <span className={`bn ${s}${lost(s) ? " lost" : ""}`}>
      <span className="brec num">{d.recOf(x) || d.subOf(x) || " "}</span>
      <Name full={d.nm(x)} />
    </span>
  );
  const country = (x: Corner, s: Side) => {
    const c = d.who(x).c;
    return (
      <span className={`bs-c s-${s}`}>
        <Flag c={c} />
        <span>{c ? COUNTRY[c] : ""}</span>
        {won(s) ? <span className="win-tag">Uzvara</span> : null}
      </span>
    );
  };
  return (
    <OpenBout k={`${e.id}-${i}`} className={`brow${main ? " main" : ""}`}>
      <span className="brow-top">
        <Photo src={photoOf(d, bt.r)} side="l" className="brow-ph" />
        <span className="brow-mid">
          <TagLine parts={boutTag(d, e, i)} className="brow-tag" />
          <span className="brow-names">
            {side(bt.r, "r")}
            <span className="bvs">vs</span>
            {side(bt.b, "b")}
          </span>
        </span>
        <Photo src={photoOf(d, bt.b)} side="r" className="brow-ph" />
        <Icon name="expand" className="brow-x" />
      </span>
      <span className="brow-strip">
        {country(bt.r, "r")}
        <BoutMid d={d} e={e} bt={bt} />
        {country(bt.b, "b")}
      </span>
    </OpenBout>
  );
}

/** One bracket box: winner ink with a gold bar, loser secondary, undecided greyed. */
function BracketBox({ d, e, i }: { d: Demo; e: Ev; i: number }) {
  const bt = e.bouts[i],
    r = bt.res,
    now = !!bt.live && d.isLive(e);
  const line = (x: Corner, s: Side) => {
    const c = r ? (r.win === s ? " w" : r.win === "n" ? "" : " l") : "";
    const tbd = d.isTbd(x);
    return (
      <span className={`bm-line${c}${tbd ? " tbd" : ""}`}>
        <Flag c={d.who(x).c} />
        <span>{tbd ? "Vēl nav zināms" : d.shortName(x)}</span>
      </span>
    );
  };
  return (
    <OpenBout
      k={`${e.id}-${i}`}
      className={`bm${now ? " now" : ""}`}
      label={`${d.nm(bt.r)} vs ${d.nm(bt.b)}`}
    >
      {line(bt.r, "r")}
      {line(bt.b, "b")}
      <span className="bm-foot">
        {r ? (
          `${method(r)} • ${r.rd}. r.`
        ) : now ? (
          <span className="bm-live">
            <span className="dot" aria-hidden="true" />
            {bt.live!.rd}. raunds • {bt.live!.t}
          </span>
        ) : (
          bt.time || "Gaidāma"
        )}
      </span>
    </OpenBout>
  );
}

/** Bracket columns (Ceturtdaļfināls, Pusfināls, Fināls) with 1px ink connectors. */
export function Bracket({ d, e, div }: { d: Demo; e: Ev; div: string }) {
  const all = d.divBouts(e, div);
  const stages = (["QF", "SF", "F"] as const).filter((st) => all.some((x) => x.bt.stage === st));
  const col = (st: (typeof stages)[number]) => {
    const ms = all.filter((x) => x.bt.stage === st);
    if (ms.length === 1)
      return (
        <div className="bk-body">
          <div className="bk-cell">
            <BracketBox d={d} e={e} i={ms[0].i} />
          </div>
        </div>
      );
    const pairs: (typeof ms)[] = [];
    for (let k = 0; k < ms.length; k += 2) pairs.push(ms.slice(k, k + 2));
    return (
      <div className="bk-body" style={{ gridTemplateRows: `repeat(${pairs.length},1fr)` }}>
        {pairs.map((p, k) => (
          <div className="bk-pair" key={k}>
            {p.map((m) => (
              <div className="bk-cell" key={m.i}>
                <BracketBox d={d} e={e} i={m.i} />
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  };
  return (
    <div className="bracket" tabIndex={0} aria-label="Turnīra tabula">
      <div
        className="bk"
        style={{
          gridTemplateColumns: `repeat(${stages.length},minmax(210px,1fr))`,
          minWidth: `${stages.length * 240 - 30}px`,
        }}
      >
        {stages.map((st, ix) => (
          <div
            key={st}
            className={`bk-col${ix === 0 ? " first" : ""}${ix === stages.length - 1 ? " last" : ""}`}
          >
            <div className="bk-h label">{STAGE[st]}</div>
            {col(st)}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Division title row: champion, live, or the prototype's other status texts. */
export function DivisionHead({ d, e, div }: { d: Demo; e: Ev; div: string }) {
  const st = d.divStatus(e, div),
    ch = d.champion(e, div);
  return (
    <div className="sec-head">
      <h3 className="sec-title">{d.divLabel(e, div)}</h3>
      {ch ? (
        <span className="aside">
          Čempions: <b className="champ">{ch}</b>
        </span>
      ) : st === "live" ? (
        <span className="status live">
          <span className="dot" aria-hidden="true" />
          Notiek
        </span>
      ) : (
        <span className="aside">{st === "upcoming" ? "Vēl nav sākusies" : "Notiek"}</span>
      )}
    </div>
  );
}

export { roundTxt };
