"use client";

import { useFilters } from "@/lib/client/filters";
import type { TeamSort } from "@/lib/data/filters";
import { TextTabs } from "@/components/ui/Controls";
import { TeamTable, type TeamRowData } from "@/components/teams/TeamTable";
import { SportChips } from "./SportChips";

const SORTS = [
  ["wr", "Uzvaru %"],
  ["wins", "Uzvaras"],
  ["ko", "KO %"],
  ["size", "Cīkstoņi"],
] as const satisfies readonly (readonly [TeamSort, string])[];

/** Komandas (the prototype's viewTeams). Orders come from the server adapter's teamsList. */
export function TeamsView({
  orders,
  rows,
}: {
  orders: Record<string, string[]>;
  rows: Record<string, TeamRowData>;
}) {
  const [s, set] = useFilters();
  const ids = orders[`${s.sport}:${s.teamSort}`] ?? [];
  return (
    <>
      <div className="controls">
        <TextTabs
          opts={SORTS}
          value={s.teamSort}
          onChange={(v) => set("teamSort", v)}
          label="Kārtot"
        />
        <SportChips />
      </div>
      {ids.length ? (
        <TeamTable rows={ids.map((id) => rows[id])} sort={s.teamSort} />
      ) : (
        <p className="empty">Nav komandu</p>
      )}
    </>
  );
}
