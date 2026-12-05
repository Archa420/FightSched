"use client";

import { useFilters } from "@/lib/client/filters";
import { SPORT_OPTS } from "@/lib/data/labels";
import { Chips } from "@/components/ui/Controls";

/** The shared sport filter (one value for the whole visit, as in the prototype). */
export function SportChips() {
  const [s, set] = useFilters();
  return (
    <Chips
      opts={SPORT_OPTS}
      value={s.sport}
      onChange={(v) => set("sport", v)}
      label="Sporta veids"
      className="sport"
    />
  );
}
