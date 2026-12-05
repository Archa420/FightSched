"use client";

import type { ReactNode } from "react";
import { useFilters } from "@/lib/client/filters";
import { SportChips } from "./SportChips";

/** Rezultāti (the prototype's viewResults): event groups in the server's order for the sport. */
export function ResultsView({
  orders,
  groups,
}: {
  orders: Record<string, string[]>;
  groups: Record<string, ReactNode>;
}) {
  const [s] = useFilters();
  const ids = orders[s.sport] ?? [];
  return (
    <>
      <div className="controls">
        <SportChips />
      </div>
      {ids.length ? (
        ids.map((id) => <div key={id}>{groups[id]}</div>)
      ) : (
        <p className="empty">Nav rezultātu</p>
      )}
    </>
  );
}
