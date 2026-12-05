"use client";

import type { ReactNode } from "react";
import { Chips, Switch, TextTabs } from "@/components/ui/Controls";
import { useFilters } from "@/lib/client/filters";
import { nextPick, type Pick } from "@/lib/data/pick";

type Div = { id: string; a: string; g: string; label: string; live: boolean };

/**
 * "Turnīra tabula": age groups as text tabs, gender as a two-way switch, weights as chips with a
 * gold dot when live (the prototype's tournamentBody). The chosen division's bracket was rendered
 * on the server; this only picks which one shows. The pick is kept per event for the visit.
 */
export function TournamentPicker({
  eventId,
  ages,
  divs,
  initial,
  panels,
}: {
  eventId: string;
  ages: [string, string][];
  divs: Div[];
  initial: Pick;
  panels: Record<string, ReactNode>;
}) {
  const [state, set] = useFilters();
  const p = state.pick[eventId] ?? initial;
  const go = (k: "a" | "g" | "d", v: string) =>
    set("pick", { ...state.pick, [eventId]: nextPick(divs, p, k, v) });
  const weights = divs.filter((d) => d.a === p.a && d.g === p.g);
  const GENDERS = [
    ["M", "Vīrieši"],
    ["S", "Sievietes"],
  ] as const;

  return (
    <>
      <section className="wrap sec">
        <h2 className="sec-title big">Turnīra tabula</h2>
        <div className="picker">
          <TextTabs label="Vecuma grupa" opts={ages} value={p.a} onChange={(v) => go("a", v)} />
          <div className="picker-row">
            <Switch
              label="Dzimums"
              opts={GENDERS}
              value={p.g as "M" | "S"}
              onChange={(v) => go("g", v)}
              disabled={(g) => !divs.some((d) => d.a === p.a && d.g === g)}
            />
            <Chips
              label="Svara kategorija"
              className="weights"
              opts={weights.map((d) => [d.id, d.label] as const)}
              value={p.d}
              onChange={(v) => go("d", v)}
              live={(id) => !!divs.find((d) => d.id === id)?.live}
            />
          </div>
        </div>
      </section>
      <section className="wrap sec div-sec" aria-live="polite">
        {p.d ? panels[p.d] : <p className="empty">Šajā grupā nav dalībnieku</p>}
      </section>
    </>
  );
}
