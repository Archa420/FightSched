import type { Metadata } from "next";
import { Suspense } from "react";
import { type Ev } from "@/lib/data";
import { SPORT_FILTERS } from "@/lib/data/filters";
import { getData } from "@/lib/data/source";
import { monthGroup } from "@/lib/domain/format";
import { EventCard } from "@/components/events/EventCard";
import { EventsView } from "@/components/lists/EventsView";

export const metadata: Metadata = { title: "Sacensības" };

export default function EventsPage() {
  return (
    <div className="wrap">
      <h1 className="title">Sacensības</h1>
      <Suspense fallback={<div style={{ minHeight: "60vh" }} />}>
        <Events />
      </Suspense>
    </div>
  );
}

async function Events() {
  const d = await getData();
  const groups: Record<string, [string, string[]][]> = {};
  for (const when of ["upcoming", "past"] as const)
    for (const sport of SPORT_FILTERS) {
      const g: [string, string[]][] = [];
      d.eventsList(when, sport).forEach((e: Ev) => {
        const k = monthGroup(e);
        const last = g.find((x) => x[0] === k);
        if (last) last[1].push(e.id);
        else g.push([k, [e.id]]);
      });
      groups[`${when}:${sport}`] = g;
    }
  const items = Object.fromEntries(d.E.map((e) => [e.id, <EventCard key={e.id} d={d} e={e} />]));
  return <EventsView groups={groups} items={items} />;
}
