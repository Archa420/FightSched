import Link from "next/link";
import type { Country } from "@/lib/demo/types";
import { Flag } from "@/components/ui/Flag";

/** Plain, serialisable fighter row data, so the same table renders on the server and in lists. */
export type FighterRowData = {
  id: string;
  n: string;
  c: Country;
  club: string;
  sport: string;
  w: string;
  rec: string;
  wr: number;
};

/**
 * The prototype's fighterList: white table with an ink header row. Desktop columns: fighter,
 * sport, club, weight, record, win %. Phones keep the name with club • weight under it and the
 * record with win % on the right.
 */
export function FighterTable({ rows }: { rows: FighterRowData[] }) {
  return (
    <div className="tbl ftbl">
      <div className="tbl-head" aria-hidden="true">
        <span>Cīkstonis</span>
        <span className="tc">Sporta veids</span>
        <span className="tc">Klubs</span>
        <span className="tc">Svara kategorija</span>
        <span className="ta-r">Rekords</span>
        <span className="tc ta-r">Uzvaru %</span>
      </div>
      {rows.map((f) => (
        <Link className="tbl-row" key={f.id} href={`/cikstoni/${f.id}`}>
          <span className="tbl-main">
            <b>
              <Flag c={f.c} />
              <span>{f.n}</span>
            </b>
            <small className="pc">
              {f.club} • {f.w}
            </small>
          </span>
          <span className="tc">{f.sport}</span>
          <span className="tc">{f.club}</span>
          <span className="tc">{f.w}</span>
          <span className="tbl-r">
            <b className="num">{f.rec}</b>
            <small className="pc num">{f.wr}%</small>
          </span>
          <span className="tc ta-r num">{f.wr}%</span>
        </Link>
      ))}
    </div>
  );
}
