import { Suspense } from "react";
import { getData } from "@/lib/data/source";
import { LiveRefresh } from "@/components/live/LiveRefresh";
import { LiveStrip, MainBout, TeamsBoard, TopFighters, UpcomingList } from "@/components/home/Home";
import { SportCards } from "@/components/home/SportCards";
import { Belt } from "@/components/shell/Shell";
import { ResultCard } from "@/components/results/ResultCard";
import { Empty, SectionHead } from "@/components/ui/Bits";

export default function HomePage() {
  return (
    <Suspense fallback={<div className="wrap" style={{ minHeight: "80vh" }} />}>
      <Home />
    </Suspense>
  );
}

async function Home() {
  const d = await getData();
  const he = d.heroEvent();
  // Events today (or since yesterday evening): the live strip and the lists follow them.
  const today = d.E.filter((e) => d.daysTo(e.date) >= -1 && d.daysTo(e.date) <= 0);
  const up = d
    .upcomingEvents()
    .filter((e) => e !== he)
    .slice(0, 3);

  return (
    <>
      <LiveStrip d={d} />
      {process.env.DATA_SOURCE === "db" && (
        <LiveRefresh slugs={today.map((e) => e.id)} live={today.some(d.isLive)} />
      )}

      <SportCards d={d} />

      {he ? (
        <>
          <Belt />
          <MainBout d={d} e={he} />
        </>
      ) : (
        <div className="wrap">
          <h1 className="title">Cīņu kalendārs</h1>
        </div>
      )}

      <section className="wrap home-sec" aria-labelledby="up-t">
        <SectionHead
          title="Tuvākās sacensības"
          id="up-t"
          href="/sacensibas"
          more="Visas sacensības"
        />
        {up.length ? <UpcomingList d={d} events={up} /> : <Empty>Nav gaidāmu sacensību</Empty>}
      </section>

      <section className="wrap home-sec" aria-labelledby="res-t">
        <SectionHead
          title="Jaunākie rezultāti"
          id="res-t"
          href="/rezultati"
          more="Visi rezultāti"
        />
        <div className="rcs rcs-2">
          {d.latestResults().map((x) => (
            <ResultCard key={`${x.e.id}-${x.i}`} d={d} x={x} />
          ))}
        </div>
      </section>

      <div className="wrap home-sec duo">
        <TopFighters d={d} />
        <TeamsBoard d={d} />
      </div>
    </>
  );
}
