import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { type Demo, type Ev } from "@/lib/data";
import { getData } from "@/lib/data/source";
import { boutCount, whenLine } from "@/lib/domain/format";
import { BoutDialogs, type Sheet } from "@/components/bout/BoutDialog";
import { boutSheet } from "@/components/bout/BoutSheet";
import {
  Bracket,
  BoutRow,
  DivisionHead,
  EventHeader,
  eventPicture,
} from "@/components/events/Event";
import { StickyEventBar } from "@/components/events/StickyEventBar";
import { LiveRefresh } from "@/components/live/LiveRefresh";
import { TournamentPicker } from "@/components/events/TournamentPicker";

export default function EventPage({ params }: PageProps<"/sacensibas/[id]">) {
  return (
    <Suspense fallback={<div className="ehead dark" style={{ minHeight: 420 }} />}>
      <Event params={params} />
    </Suspense>
  );
}

async function Event({ params }: { params: PageProps<"/sacensibas/[id]">["params"] }) {
  const { id } = await params;
  const d = await getData();
  const e = d.EX[id];
  if (!e) notFound();

  const sheets: Record<string, Sheet> = Object.fromEntries(
    e.bouts.map((_, i) => [`${e.id}-${i}`, boutSheet(d, e, i)]),
  );

  return (
    <BoutDialogs eventId={e.id} sheets={sheets}>
      <EventHeader d={d} e={e} />
      <StickyEventBar
        id={e.id}
        name={e.n}
        line={`${whenLine(e)} • ${e.venue}, ${e.city}`}
        image={eventPicture(e)}
      />
      {e.bracket ? <Tournament d={d} e={e} /> : <FightCard d={d} e={e} />}
      {e.participants?.length ? <Participants e={e} /> : null}
      {process.env.DATA_SOURCE === "db" && d.daysTo(e.date) >= -1 && d.daysTo(e.date) <= 0 && (
        <LiveRefresh slugs={[e.id]} live={d.isLive(e)} />
      )}
    </BoutDialogs>
  );
}

/** Fighters the federation accepted for the event (not yet in a bout). */
function Participants({ e }: { e: Ev }) {
  const list = e.participants ?? [];
  return (
    <section className="wrap sec" aria-labelledby="dalibnieki-t">
      <div className="sec-head">
        <h2 className="sec-title big" id="dalibnieki-t">
          Dalībnieki
        </h2>
        <span className="aside">{list.length}</span>
      </div>
      <ul className="parts">
        {list.map((p, i) => (
          <li key={`${p.n}-${i}`}>
            <span className="pn">{p.id ? <Link href={`/cikstoni/${p.id}`}>{p.n}</Link> : p.n}</span>
            {p.club && <span className="pc">{p.club}</span>}
            {p.w && <span className="pw">{p.w}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function FightCard({ d, e }: { d: Demo; e: Ev }) {
  return (
    <section className="wrap sec card-sec" aria-labelledby="cinas-t">
      <div className="sec-head">
        <h2 className="sec-title big" id="cinas-t">
          Cīņas
        </h2>
        <span className="aside">{boutCount(e.bouts.length)}</span>
      </div>
      <div className="brows">
        {e.bouts.map((_, i) => (
          <BoutRow key={i} d={d} e={e} i={i} />
        ))}
      </div>
    </section>
  );
}

function Tournament({ d, e }: { d: Demo; e: Ev }) {
  const divs = e.divs || [];
  const panels = Object.fromEntries(
    divs.map((v) => [
      v.id,
      <div key={v.id}>
        <DivisionHead d={d} e={e} div={v.id} />
        <Bracket d={d} e={e} div={v.id} />
      </div>,
    ]),
  );
  return (
    <TournamentPicker
      eventId={e.id}
      ages={d.ageGroups(e).map(([a, n]) => [a, n] as [string, string])}
      divs={divs.map((v) => ({ ...v, live: d.divStatus(e, v.id) === "live" }))}
      initial={d.defaultPick(e)}
      panels={panels}
    />
  );
}
