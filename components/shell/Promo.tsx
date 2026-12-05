import { timeOf } from "@/lib/data";
import { getData } from "@/lib/data/source";
import { evDate, matchupOf } from "@/lib/domain/format";
import { PromoBar } from "./PromoBar";

/** Server part of the promo bar: the next main event, chosen by the home hero's rule. */
export async function Promo() {
  const d = await getData();
  const e = d.heroEvent();
  if (!e) return null;
  const bt = e.bouts[0];
  const solo = e.bracket || !matchupOf(d, bt);
  return (
    <PromoBar
      id={e.id}
      name={e.n}
      date={`${evDate(e, d.now)} • ${timeOf(e)}`}
      matchup={solo ? null : matchupOf(d, bt)}
    />
  );
}
