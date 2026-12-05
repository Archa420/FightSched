import Link from "next/link";
import type { Demo, Ev } from "@/lib/data";
import { SPORTS, STAGE, startOf, wr } from "@/lib/data";
import { boutTag, fighterCount, matchupOf, wName, whenLine } from "@/lib/domain/format";
import { ButtonLink } from "@/components/ui/Button";
import { Countdown } from "@/components/ui/Countdown";
import { SaveButton } from "@/components/ui/Fav";
import { Flag } from "@/components/ui/Flag";
import { Icon } from "@/components/ui/Icon";
import { Photo } from "@/components/ui/Photo";
import { SectionHead } from "@/components/ui/Bits";
import { TagLine } from "@/components/events/TagLine";
import type { Corner } from "@/lib/demo/types";

const RING = "/img/ring.jpg";

/** Ink bar while a bout is live. Links to the event, as in the prototype. */
export function LiveStrip({ d }: { d: Demo }) {
  const lb = d.liveBout();
  if (!lb) return null;
  const { e, bt } = lb;
  return (
    <Link className="live-strip dark" href={`/sacensibas/${e.id}`}>
      <span className="wrap ls-in">
        <span className="status live">
          <span className="dot" aria-hidden="true" />
          Tiešraide
        </span>
        <span className="ls-txt">
          <b>{e.n}</b>
          <span>
            <span className="ls-stage">{STAGE[bt.stage!]}: </span>
            {d.sur(bt.r)} <span className="vs">vs</span> {d.sur(bt.b)} • {bt.live!.rd}. raunds
          </span>
        </span>
        <span className="ls-go">
          Skatīties
          <Icon name="arrow" />
        </span>
      </span>
    </Link>
  );
}

const photoOf = (d: Demo, x: Corner) => (typeof x === "string" ? d.FX[x].photo : null);

/** Hero for the next main event (the prototype's hero(); chosen by heroEvent()). */
export function Hero({ d, e }: { d: Demo; e: Ev }) {
  const bt = e.bouts[0];
  const m = matchupOf(d, bt);
  const solo = !!e.bracket || !m;
  const tags = boutTag(d, e, 0);
  const pa = photoOf(d, bt.r),
    pb = photoOf(d, bt.b);
  const fighter = (x: Corner) => (
    <span className="hf">
      <Flag c={d.who(x).c} />
      <span className="hf-n">{d.nm(x)}</span>
      {typeof x === "string" ? <b className="num">{d.recOf(x)}</b> : null}
    </span>
  );
  return (
    <section className="hero" aria-labelledby="hero-t">
      <div className="hero-media">
        {!solo && pa && pb ? (
          <>
            <Photo src={pa} side="l" tone="dark" className="hero-ph l" />
            <Photo src={pb} side="r" tone="dark" className="hero-ph r" />
          </>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="hero-img" src={e.image || RING} alt="" />
        )}
        <span className="hero-diag" aria-hidden="true" />
      </div>
      <div className="hero-card">
        <p className="label">
          {e.n} • {SPORTS[e.sport]}
        </p>
        <h1 className="hero-m" id="hero-t">
          {solo ? (
            e.n
          ) : (
            <Link href={`/sacensibas/${e.id}/0`}>
              {m![0]} <span className="vs">vs</span> {m![1]}
            </Link>
          )}
        </h1>
        {!solo ? <TagLine parts={tags} className="hero-tag" /> : null}
        {!solo ? (
          <div className="hero-fs">
            {fighter(bt.r)}
            {fighter(bt.b)}
          </div>
        ) : null}
        <p className="hero-when">
          <span>{whenLine(e)}</span>
          <span>
            {e.venue}, {e.city}
          </span>
        </p>
        <div className="hero-cta">
          <ButtonLink href={`/sacensibas/${e.id}`} variant="black">
            Cīņu kartīte
          </ButtonLink>
          <SaveButton k="e" id={e.id} variant="outline" />
        </div>
      </div>
    </section>
  );
}

/** Ink panel "Labākie cīkstoņi" (the prototype's topFighters board). */
export function TopFighters({ d }: { d: Demo }) {
  return (
    <section className="topf dark" aria-labelledby="topf-t">
      <SectionHead title="Labākie cīkstoņi" id="topf-t" />
      <ol className="topf-list">
        {d.topFighters().map((f, i) => (
          <li key={f.id}>
            <Link className="topf-row" href={`/cikstoni/${f.id}`}>
              <span className="rank num" aria-label={`${i + 1}. vieta`}>
                {i + 1}
              </span>
              <span className="topf-txt">
                <small className="label">
                  {SPORTS[f.sport]} • {wName(f.w)}
                </small>
                <b>
                  <Flag c={f.c} />
                  <span>{f.n}</span>
                </b>
              </span>
              <span className="topf-r">
                <b className="num">{f.rec.join("-")}</b>
                <small>{wr(f)}% uzvaru</small>
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <Link className="more" href="/cikstoni">
        Visi cīkstoņi
        <Icon name="arrow" />
      </Link>
    </section>
  );
}

/** Full-width ink band for the hero event, with the countdown box on its bottom edge. */
export function EventBand({ d, e }: { d: Demo; e: Ev }) {
  const bt = e.bouts[0];
  const m = matchupOf(d, bt);
  const solo = !!e.bracket || !m;
  return (
    <section className="band dark" aria-label={e.n}>
      <div className="wrap band-in">
        {!solo ? <Photo src={photoOf(d, bt.r)} side="l" tone="dark" className="band-ph" /> : null}
        <div className="band-mid">
          <p className="label">{e.n}</p>
          <p className="band-m">
            {solo ? (
              e.n
            ) : (
              <>
                {m![0]} <span className="vs">vs</span> {m![1]}
              </>
            )}
          </p>
          <p className="band-when">{whenLine(e)}</p>
        </div>
        {!solo ? <Photo src={photoOf(d, bt.b)} side="r" tone="dark" className="band-ph" /> : null}
      </div>
      <div className="band-count">
        <Countdown at={startOf(e).getTime()} now={d.now.getTime()} />
      </div>
    </section>
  );
}

/** White table with an ink header row (the prototype's "Komandas" board). */
export function TeamsBoard({ d }: { d: Demo }) {
  return (
    <section className="wrap sec" aria-labelledby="teams-t">
      <SectionHead title="Komandas" id="teams-t" href="/komandas" more="Visas komandas" />
      <div className="tbl board">
        <div className="tbl-head" aria-hidden="true">
          <span>#</span>
          <span>Komanda</span>
          <span className="ta-r">Uzvaru %</span>
        </div>
        {d.topClubs().map((c, i) => (
          <Link className="tbl-row" key={c.id} href={`/komandas/${c.id}`}>
            <span className="rank-t num">{i + 1}</span>
            <span className="tbl-main">
              <b>
                {c.countries.map((x) => (
                  <Flag key={x} c={x} />
                ))}
                <span>{c.n}</span>
              </b>
              <small>
                {c.sports.map((k) => SPORTS[k]).join(", ")} • {fighterCount(c.members.length)}
              </small>
            </span>
            <span className="tbl-r">
              <b className="num">{wr(c)}%</b>
              <small className="num">{c.rec.join("-")}</small>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
