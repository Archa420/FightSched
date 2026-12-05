import type { Metadata } from "next";
import { Suspense } from "react";
import { getData } from "@/lib/data/source";
import { EventCard } from "@/components/events/EventCard";
import { fighterRow } from "@/components/fighters/rows";
import { FavoritesView } from "@/components/lists/FavoritesView";

export const metadata: Metadata = { title: "Favorīti" };

export default function FavoritesPage() {
  return (
    <div className="wrap">
      <h1 className="title">Favorīti</h1>
      <Suspense fallback={<div style={{ minHeight: "60vh" }} />}>
        <Favorites />
      </Suspense>
    </div>
  );
}

async function Favorites() {
  const d = await getData();
  return (
    <FavoritesView
      events={d.E.map((e) => [e.id, <EventCard key={e.id} d={d} e={e} />])}
      fighters={d.F.map(fighterRow)}
    />
  );
}
