import type { Metadata } from "next";
import { Suspense } from "react";
import { SPORTS, koRate, wr } from "@/lib/data";
import { SPORT_FILTERS, TEAM_SORTS } from "@/lib/data/filters";
import { getData } from "@/lib/data/source";
import { TeamsView } from "@/components/lists/TeamsView";

export const metadata: Metadata = { title: "Komandas" };

export default function TeamsPage() {
  return (
    <div className="wrap">
      <h1 className="title">Komandas</h1>
      <Suspense fallback={<div style={{ minHeight: "60vh" }} />}>
        <Teams />
      </Suspense>
    </div>
  );
}

async function Teams() {
  const d = await getData();
  const orders: Record<string, string[]> = {};
  for (const s of SPORT_FILTERS)
    for (const k of TEAM_SORTS) orders[`${s}:${k}`] = d.teamsList(s, k).map((c) => c.id);
  const rows = Object.fromEntries(
    d.CLUBS.map((c) => [
      c.id,
      {
        id: c.id,
        n: c.n,
        countries: c.countries,
        sports: c.sports.map((k) => SPORTS[k]).join(", "),
        size: c.members.length,
        rec: c.rec.join("-"),
        wr: wr(c),
        ko: koRate(c),
      },
    ]),
  );
  return <TeamsView orders={orders} rows={rows} />;
}
