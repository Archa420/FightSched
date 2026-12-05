import type { Metadata } from "next";
import { Suspense } from "react";
import { SPORTS, type BoutRef, type Demo, type Ev } from "@/lib/data";
import { SPORT_FILTERS } from "@/lib/data/filters";
import { getData } from "@/lib/data/source";
import { evDate } from "@/lib/domain/format";
import { ButtonLink } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { ResultCard } from "@/components/results/ResultCard";
import { ResultsView } from "@/components/lists/ResultsView";

export const metadata: Metadata = { title: "Rezultāti" };

export default function ResultsPage() {
  return (
    <div className="wrap">
      <h1 className="title">Rezultāti</h1>
      <Suspense fallback={<div style={{ minHeight: "60vh" }} />}>
        <Results />
      </Suspense>
    </div>
  );
}

/** One event's results (the prototype's viewResults group). */
function Group({ d, e, xs }: { d: Demo; e: Ev; xs: BoutRef[] }) {
  return (
    <section className="sec rgroup" aria-labelledby={`r-${e.id}`}>
      <div className="sec-head">
        <div className="sh">
          <h2 className="sec-title" id={`r-${e.id}`}>
            {e.n}
          </h2>
          <span className="aside">
            {d.isLive(e) ? "Šodien" : evDate(e, d.now)} • {e.city} • {SPORTS[e.sport]}
            {e.bracket ? " • finālu rezultāti" : ""}
          </span>
        </div>
        <ButtonLink href={`/sacensibas/${e.id}`} variant="outline" className="sm">
          {e.bracket ? "Turnīra tabula" : "Visas cīņas"}
          <Icon name="arrow" />
        </ButtonLink>
      </div>
      <div className="rcs">
        {xs.map((x) => (
          <ResultCard key={x.i} d={d} x={x} top={false} />
        ))}
      </div>
    </section>
  );
}

async function Results() {
  const d = await getData();
  const all = d.resultsFeed("all");
  const orders = Object.fromEntries(
    SPORT_FILTERS.map((s) => [s, [...new Set(d.resultsFeed(s).map((x) => x.e.id))]]),
  );
  const groups = Object.fromEntries(
    [...new Set(all.map((x) => x.e))].map((e) => [
      e.id,
      <Group key={e.id} d={d} e={e} xs={all.filter((x) => x.e === e)} />,
    ]),
  );
  return <ResultsView orders={orders} groups={groups} />;
}
