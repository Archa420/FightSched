/** Bracket picker step, ported from the prototype's data-pick click handler. Pure, client-safe. */
export type Pick = { a: string; g: string; d: string | null };
export type DivRef = { id: string; a: string; g: string };

export function nextPick(divs: DivRef[], p: Pick, k: "a" | "g" | "d", v: string): Pick {
  const q = { ...p, [k]: v };
  if (k === "a") {
    if (!divs.some((d) => d.a === v && d.g === q.g)) q.g = divs.find((d) => d.a === v)!.g;
    q.d = (divs.find((d) => d.a === q.a && d.g === q.g) || { id: null }).id;
  }
  if (k === "g") q.d = (divs.find((d) => d.a === q.a && d.g === v) || { id: null }).id;
  return q;
}
