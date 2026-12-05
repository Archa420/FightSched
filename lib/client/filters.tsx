"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import type { SportFilter, TeamSort } from "@/lib/data";

/**
 * The prototype's global `state` object: {pick, teamSort, sport, q, weight, when}.
 * One instance lives in the public layout, so, as in the prototype, the sport filter is shared by
 * Sacensības, Cīkstoņi, Komandas and Rezultāti for the whole visit.
 */
export type Pick = { a: string; g: string; d: string | null };
export type FilterState = {
  pick: Record<string, Pick>;
  teamSort: TeamSort;
  sport: SportFilter;
  q: string;
  weight: string;
  when: "upcoming" | "past";
};

const INITIAL: FilterState = {
  pick: {},
  teamSort: "wr",
  sport: "all",
  q: "",
  weight: "all",
  when: "upcoming",
};

type Ctx = [FilterState, <K extends keyof FilterState>(k: K, v: FilterState[K]) => void];
const FiltersContext = createContext<Ctx | null>(null);

export function FiltersProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(INITIAL);
  const set: Ctx[1] = (k, v) => setState((s) => ({ ...s, [k]: v }));
  return <FiltersContext value={[state, set]}>{children}</FiltersContext>;
}

export function useFilters(): Ctx {
  const ctx = useContext(FiltersContext);
  if (!ctx) throw new Error("useFilters needs <FiltersProvider>");
  return ctx;
}
