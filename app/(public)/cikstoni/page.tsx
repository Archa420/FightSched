import type { Metadata } from "next";
import { Suspense } from "react";
import { fighterKey } from "@/lib/data";
import { SPORT_FILTERS } from "@/lib/data/filters";
import { getData } from "@/lib/data/source";
import { wName } from "@/lib/domain/format";
import { fighterRow } from "@/components/fighters/rows";
import { FightersView } from "@/components/lists/FightersView";

export const metadata: Metadata = { title: "Cīkstoņi" };

export default function FightersPage() {
  return (
    <div className="wrap">
      <h1 className="title">Cīkstoņi</h1>
      <Suspense fallback={<div style={{ minHeight: "60vh" }} />}>
        <Fighters />
      </Suspense>
    </div>
  );
}

async function Fighters() {
  const d = await getData();
  // The adapter's own order (sorted by wins); the view filters it with the same function.
  const rows = d
    .fightersList("all", "all", "")
    .map((f) => ({ ...fighterRow(f), key: fighterKey(f) }));
  const weights = Object.fromEntries(
    SPORT_FILTERS.map((s) => [s, d.weightsFor(s).map((w) => [w, wName(w)] as [string, string])]),
  );
  return <FightersView rows={rows} weights={weights} />;
}
