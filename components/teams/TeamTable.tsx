import Link from "next/link";
import type { Country } from "@/lib/demo/types";
import type { TeamSort } from "@/lib/data/filters";
import { Flag } from "@/components/ui/Flag";
import { plural } from "@/lib/domain/lv";

/** Plain, serialisable club row data. */
export type TeamRowData = {
  id: string;
  n: string;
  countries: Country[];
  sports: string;
  size: number;
  rec: string;
  wr: number;
  ko: number;
};

const members = (n: number) => `${n} ${plural(n, "cīkstonis", "cīkstoņi")}`;

/**
 * The prototype's Komandas table. The sorted column is bold in ink with a gold header label;
 * on phones the right-hand value follows the sort, as in the prototype.
 */
export function TeamTable({ rows, sort }: { rows: TeamRowData[]; sort: TeamSort }) {
  const on = (k: TeamSort) => (sort === k ? " on" : "");
  const big = (c: TeamRowData) =>
    ({
      wr: [`${c.wr}%`, c.rec],
      wins: [c.rec, `${c.wr}%`],
      ko: [`${c.ko}%`, "ar KO"],
      size: [String(c.size), plural(c.size, "cīkstonis", "cīkstoņi")],
    })[sort];
  return (
    <div className="tbl ttbl">
      <div className="tbl-head" aria-hidden="true">
        <span>#</span>
        <span>Komanda</span>
        <span className="tc">Sporta veidi</span>
        <span className={`tc ta-r${on("size")}`}>Cīkstoņi</span>
        <span className={`tc ta-r${on("wins")}`}>Rekords</span>
        <span className={`tc ta-r${on("ko")}`}>KO %</span>
        <span className={`tc ta-r${on("wr")}`}>Uzvaru %</span>
        <span className="pc" />
      </div>
      {rows.map((c, i) => {
        const [b, s] = big(c);
        return (
          <Link className="tbl-row" key={c.id} href={`/komandas/${c.id}`}>
            <span className="rank-t num">{i + 1}</span>
            <span className="tbl-main">
              <b>
                {c.countries.map((x) => (
                  <Flag key={x} c={x} />
                ))}
                <span>{c.n}</span>
              </b>
              <small className="pc">
                {c.sports}
                {sort === "size" ? "" : ` • ${members(c.size)}`}
              </small>
            </span>
            <span className="tc">{c.sports}</span>
            <span className={`tc ta-r num${on("size")}`}>{c.size}</span>
            <span className={`tc ta-r num${on("wins")}`}>{c.rec}</span>
            <span className={`tc ta-r num${on("ko")}`}>{c.ko}%</span>
            <span className={`tc ta-r num${on("wr")}`}>{c.wr}%</span>
            <span className="tbl-r pc">
              <b className="num">{b}</b>
              <small>{s}</small>
            </span>
          </Link>
        );
      })}
    </div>
  );
}
