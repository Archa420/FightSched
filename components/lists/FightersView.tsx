"use client";

import { useFilters } from "@/lib/client/filters";
import { effectiveWeight, matchFighter, type FighterKey } from "@/lib/data/filters";
import { Search, Select } from "@/components/ui/Controls";
import { FighterTable, type FighterRowData } from "@/components/fighters/FighterTable";
import { SportChips } from "./SportChips";

/**
 * Cīkstoņi (the prototype's viewFighters). Rows arrive sorted by wins; the filter is the same
 * function the server adapter uses (lib/data/filters.ts).
 */
export function FightersView({
  rows,
  weights,
}: {
  rows: (FighterRowData & { key: FighterKey })[];
  weights: Record<string, [string, string][]>;
}) {
  const [s, set] = useFilters();
  const ws = weights[s.sport] ?? [];
  const w = effectiveWeight(
    ws.map(([v]) => v),
    s.weight,
  );
  const list = rows.filter((f) => matchFighter(f.key, s.sport, w, s.q));
  return (
    <>
      <div className="controls">
        <Search
          value={s.q}
          onChange={(v) => set("q", v)}
          placeholder="Meklēt vārdu vai klubu"
          label="Meklēt cīkstoni"
        />
        <SportChips />
        <Select
          id="weight"
          label="Svara kategorija"
          opts={[["all", "Visas kategorijas"], ...ws]}
          value={w}
          onChange={(v) => set("weight", v)}
        />
      </div>
      {list.length ? (
        <FighterTable rows={list.map(({ key: _k, ...f }) => f)} />
      ) : (
        <p className="empty">Nekas netika atrasts</p>
      )}
    </>
  );
}
