import { COUNTRY } from "@/lib/data/labels";
import type { Country } from "@/lib/demo/types";

/** Flat striped flag (the prototype's flag()), labelled with the Latvian country name. */
export function Flag({ c }: { c?: Country }) {
  if (!c) return null;
  const name = COUNTRY[c] || c;
  return <span className={`flag f-${c}`} title={name} role="img" aria-label={name} />;
}
