import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Demo, Ev } from "@/lib/data";
import { COUNTRY, SPORTS, STAGE, startOf, wr } from "@/lib/data";
import {
  boutTag,
  dateBlock,
  dayTime,
  matchupOf,
  statusOf,
  tagText,
  tournamentSummary,
  wName,
  whenFull,
} from "@/lib/domain/format";
import { sportStyle } from "@/lib/sports";
import { ButtonLink } from "@/components/ui/Button";
import { Countdown } from "@/components/ui/Countdown";
import { FavStar, SaveButton } from "@/components/ui/Fav";
import { Flag } from "@/components/ui/Flag";
import { Icon } from "@/components/ui/Icon";
import { SectionHead } from "@/components/ui/Bits";
import { Status } from "@/components/ui/Status";
import type { Corner } from "@/lib/demo/types";

/** White bar while a bout is live. Links to the event. */
export function LiveStrip({ d }: { d: Demo }) {
  const lb = d.liveBout();
  if (!lb) return null;
  const { e, bt } = lb;
  return (
    <Link className="live-strip" href={`/sacensibas/${e.id}`}>
      <span className="wrap ls-in">
        <span className="status live">
          <span className="dot" aria-hidden="true" />
          Tiešraide
        </span>
        <b>{e.n}</b>
        <span>
          {bt.stage ? `${STAGE[bt.stage]}: ` : null}
          {d.sur(bt.r)} <span className="vs">vs</span> {d.sur(bt.b)}, {bt.live!.rd}. raunds
        </span>
        <span className="ls-go">
          Skatīties
          <Icon name="arrow" />
        </span>
      </span>
    </Link>
  );
}

/** One side of the comparison: what the data has for a fighter or an entrant without a profile. */
function facts(d: Demo, x: Corner) {
  if (typeof x === "string") {
    const f = d.FX[x];
    return {
      rec: f.rec.join("-"),
      wr: `${wr(f)}%`,
      age: f.age ? String(f.age) : "",
      h: f.h ? `${f.h} cm` : "",
      reach: f.reach ? `${f.reach} cm` : "",
      sub: f.club,
    };
  }
  return {
    rec: "",
    wr: "",
    age: x.age ? String(x.age) : "",
    h: "",
    reach: "",
    sub: (x.c && COUNTRY[x.c]) || "",
  };
}

const ROWS = [
  ["rec", "Rekords"],
  ["wr", "Uzvaru %"],
  ["age", "Vecums"],
  ["h", "Augums"],
  ["reach", "Roku vēziens"],
] as const;

/**
 * The next main event (heroEvent()) on ink: both fighters with flag and club, then a comparison,
 * record first. On the right a gold block with date, place, countdown, card link and save. The
 * names are the page's one h1. A tournament, or a main bout still undecided, shows only what the
 * data has.
 */
export function MainBout({ d, e }: { d: Demo; e: Ev }) {
  const bt = e.bouts[0];
  const m = bt ? matchupOf(d, bt) : null;
  const solo = !!e.bracket || !m;
  const href = `/sacensibas/${e.id}`;
  const a = solo ? null : facts(d, bt.r),
    b = solo ? null : facts(d, bt.b);
  const rows = a && b ? ROWS.filter(([k]) => a[k] || b[k]) : [];
  const weight = bt && !e.bracket ? wName(bt.w) : "";
  const sub = [SPORTS[e.sport], weight && weight[0].toLowerCase() + weight.slice(1)]
    .filter(Boolean)
    .join(", ");
  // The tag line without the weight, which the line under it already gives.
  const tags = bt && !e.bracket ? boutTag(d, e, 0).filter((t) => t.text !== weight) : [];
  const side = (x: Corner, f: { sub: string }) => (
    <span className="mb-f">
      <Flag c={d.who(x).c} />
      {f.sub}
    </span>
  );
  return (
    <section className="mainb dark" aria-labelledby="mainb-t">
      <div className="wrap mainb-in">
        <div className="mainb-l">
          {solo ? (
            <>
              <p className="mainb-sub">{sub}</p>
              <h1 className="mainb-solo" id="mainb-t">
                <Link href={href}>{e.n}</Link>
              </h1>
              {e.bracket ? <p className="mainb-sub">{tournamentSummary(e)}</p> : null}
            </>
          ) : (
            <>
              <div className="mainb-head">
                <h2>{e.n}</h2>
                <p>
                  {tagText(tags)}
                  <br />
                  {sub}
                </p>
              </div>
              <h1 className="mainb-names" id="mainb-t">
                <Link href={`${href}/0`}>{d.nm(bt.r)}</Link>
                <span className="sr"> pret </span>
                <Link href={`${href}/0`}>{d.nm(bt.b)}</Link>
              </h1>
              <div className="mainb-two">
                {side(bt.r, a!)}
                {side(bt.b, b!)}
              </div>
              {rows.length ? (
                <table className="mainb-t">
                  <tbody>
                    {rows.map(([k, label]) => (
                      <tr key={k} className={k === "rec" ? "rec" : undefined}>
                        <td className="num">{a![k] || "–"}</td>
                        <th scope="row">{label}</th>
                        <td className="num">{b![k] || "–"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
            </>
          )}
        </div>
        <div className="mainb-side">
          <p>
            <b>{whenFull(e)}</b>
            <br />
            {e.venue}, {e.city}
          </p>
          <Countdown at={startOf(e).getTime()} now={d.now.getTime()} className="mainb-count" />
          <ButtonLink href={href} variant="black">
            Cīņu kartīte
          </ButtonLink>
          <SaveButton k="e" id={e.id} variant="outline" />
        </div>
      </div>
    </section>
  );
}

/** Small sport photo in a list row (the sport's mark, never a fighter's picture). */
function SportThumb({ e }: { e: Ev }) {
  const s = sportStyle(e.sport);
  return (
    <span className={`ag-ic ${s?.tone ?? ""}`} aria-hidden="true">
      {s?.photo ? (
        <Image
          src={s.photo.src}
          width={s.photo.width}
          height={s.photo.height}
          alt=""
          sizes="76px"
          style={{ objectPosition: s.photo.pos }}
        />
      ) : null}
    </span>
  );
}

/** "Tuvākās sacensības" as a plain list: date, sport photo, name, main bout, status, star. */
export function UpcomingList({ d, events }: { d: Demo; events: Ev[] }) {
  return (
    <ul className="ag">
      {events.map((e) => {
        const db = dateBlock(e);
        const m = !e.bracket && e.bouts[0] ? matchupOf(d, e.bouts[0]) : null;
        return (
          <li key={e.id}>
            <Link className="ag-a" href={`/sacensibas/${e.id}`}>
              <span className="ag-d">
                <b className="num">{db.day}</b>
                {db.month}
              </span>
              <SportThumb e={e} />
              <span className="ag-n">
                <b>{e.n}</b>
                <span>
                  {SPORTS[e.sport]} • {e.venue}, {e.city}
                </span>
              </span>
              <span className="ag-m">
                <b>
                  {e.bracket ? (
                    tournamentSummary(e)
                  ) : m ? (
                    <>
                      {m[0]} <span className="vs">vs</span> {m[1]}
                    </>
                  ) : (
                    "Galvenā cīņa vēl nav zināma"
                  )}
                </b>
                <span>{dayTime(e)}</span>
              </span>
              <span className="ag-st">
                <Status s={statusOf(d, e)} />
              </span>
            </Link>
            <FavStar k="e" id={e.id} label={e.n} />
          </li>
        );
      })}
    </ul>
  );
}

function BoardList({ children }: { children: ReactNode }) {
  return <ol className="ls">{children}</ol>;
}

/** "Labākie cīkstoņi": name, sport and weight, the record big on the right. */
export function TopFighters({ d }: { d: Demo }) {
  return (
    <section aria-labelledby="topf-t">
      <SectionHead title="Labākie cīkstoņi" id="topf-t" href="/cikstoni" more="Visi cīkstoņi" />
      <BoardList>
        {d.topFighters().map((f, i) => (
          <li key={f.id}>
            <Link className="ls-row topf-row" href={`/cikstoni/${f.id}`}>
              <span className="sr">{i + 1}. vieta: </span>
              <span className="ls-n">
                <b>
                  <Flag c={f.c} />
                  {f.n}
                </b>
                <span>
                  {SPORTS[f.sport]} • {wName(f.w)}
                </span>
              </span>
              <b className="num big">{f.rec.join("-")}</b>
            </Link>
          </li>
        ))}
      </BoardList>
    </section>
  );
}

/** "Komandas": name and record, win rate big on the right. */
export function TeamsBoard({ d }: { d: Demo }) {
  return (
    <section aria-labelledby="teams-t">
      <SectionHead title="Komandas" id="teams-t" href="/komandas" more="Visas komandas" />
      <BoardList>
        {d.topClubs().map((c, i) => (
          <li key={c.id}>
            <Link className="ls-row team-row" href={`/komandas/${c.id}`}>
              <span className="sr">{i + 1}. vieta: </span>
              <span className="ls-n">
                <b>
                  {c.countries.map((x) => (
                    <Flag key={x} c={x} />
                  ))}
                  {c.n}
                </b>
                <span className="num">{c.rec.join("-")}</span>
              </span>
              <b className="num big">{wr(c)}%</b>
            </Link>
          </li>
        ))}
      </BoardList>
    </section>
  );
}
