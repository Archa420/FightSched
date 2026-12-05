import { Suspense } from "react";
import { getData } from "@/lib/data/source";
import { EventBand, Hero, LiveStrip, TeamsBoard, TopFighters } from "@/components/home/Home";
import { Carousel } from "@/components/home/Carousel";
import { EventCard } from "@/components/events/EventCard";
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
  const up = d
    .upcomingEvents()
    .filter((e) => e !== he)
    .slice(0, 3);

  return (
    <>
      <LiveStrip d={d} />

      {he ? (
        <div className="wrap lead">
          <Hero d={d} e={he} />
          <TopFighters d={d} />
        </div>
      ) : (
        <div className="wrap">
          <h1 className="title">Cīņu kalendārs</h1>
        </div>
      )}

      {he ? <EventBand d={d} e={he} /> : null}

      <section className="greyband" aria-labelledby="up-t">
        <div className="wrap">
          <SectionHead
            title="Tuvākās sacensības"
            id="up-t"
            href="/sacensibas"
            more="Visas sacensības"
          />
          {up.length ? (
            <Carousel label="Tuvākās sacensības">
              {up.map((e) => (
                <div role="listitem" className="car-item" key={e.id}>
                  <EventCard d={d} e={e} layout="card" />
                </div>
              ))}
            </Carousel>
          ) : (
            <Empty>Nav gaidāmu sacensību</Empty>
          )}
        </div>
      </section>

      <section className="wrap sec" aria-labelledby="res-t">
        <SectionHead
          title="Jaunākie rezultāti"
          id="res-t"
          href="/rezultati"
          more="Visi rezultāti"
        />
        <div className="rcs">
          {d.latestResults().map((x) => (
            <ResultCard key={`${x.e.id}-${x.i}`} d={d} x={x} />
          ))}
        </div>
      </section>

      <TeamsBoard d={d} />
    </>
  );
}
