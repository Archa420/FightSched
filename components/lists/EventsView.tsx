"use client";

import type { ReactNode } from "react";
import { useFilters } from "@/lib/client/filters";
import { TextTabs } from "@/components/ui/Controls";
import { SportChips } from "./SportChips";

const WHEN = [
  ["upcoming", "Gaidāmās"],
  ["past", "Notikušās"],
] as const;

/**
 * Sacensības (the prototype's viewEvents). The server sends every event row once and, for each
 * when × sport, the month groups in order; this view only picks which to show.
 */
export function EventsView({
  groups,
  items,
}: {
  groups: Record<string, [string, string[]][]>;
  items: Record<string, ReactNode>;
}) {
  const [s, set] = useFilters();
  const list = groups[`${s.when}:${s.sport}`] ?? [];
  return (
    <>
      <div className="controls">
        <TextTabs opts={WHEN} value={s.when} onChange={(v) => set("when", v)} label="Sacensības" />
        <SportChips />
      </div>
      {list.length ? (
        list.map(([month, ids]) => (
          <section className="sec" key={month}>
            <h2 className="sec-title">{month}</h2>
            <div className="evlist">
              {ids.map((id) => (
                <div key={id}>{items[id]}</div>
              ))}
            </div>
          </section>
        ))
      ) : (
        <p className="empty">Nav sacensību</p>
      )}
    </>
  );
}
