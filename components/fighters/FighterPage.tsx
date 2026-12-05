import Link from "next/link";
import type { Demo, Fighter, Hist, Outcome } from "@/lib/data";
import { COUNTRY, SPORTS, koRate, wr } from "@/lib/data";
import { matchupOf, plural, statusOf, wName } from "@/lib/domain/format";
import { DateBlock, StatBand } from "@/components/ui/Bits";
import { SaveButton } from "@/components/ui/Fav";
import { Flag } from "@/components/ui/Flag";
import { PageHead } from "@/components/ui/PageHead";
import { Photo } from "@/components/ui/Photo";
import { Status } from "@/components/ui/Status";
import { dayTime } from "@/lib/domain/format";
import { HistRow } from "./HistRow";

/** The prototype's five-number stat band for a fighter or a club. */
export function RecordBand({ x }: { x: Pick<Fighter, "rec" | "wm"> }) {
  const [w, l, n] = x.rec;
  return (
    <div className="wrap">
      <StatBand
        items={[
          [w, plural(w, "Uzvara", "Uzvaras")],
          [l, plural(l, "Zaudējums", "Zaudējumi")],
          [n, plural(n, "Neizšķirts", "Neizšķirti")],
          [`${wr(x)}%`, "Uzvaru %", true],
          [`${koRate(x)}%`, "Uzvaras ar KO"],
        ]}
      />
    </div>
  );
}

export function streakText({ n, k }: { n: number; k: Outcome | null }): string {
  if (!k) return "–";
  if (n === 1) return k === "U" ? "1 uzvara" : k === "Z" ? "1 zaudējums" : "1 neizšķirts";
  const w =
    k === "U"
      ? plural(n, "uzvara", "uzvaras")
      : k === "Z"
        ? plural(n, "zaudējums", "zaudējumi")
        : plural(n, "neizšķirts", "neizšķirti");
  return `${n} ${w} pēc kārtas`;
}

export function FighterHeader({ f }: { f: Fighter }) {
  return (
    <PageHead
      className="phead"
      back={{ href: "/cikstoni", label: "Cīkstoņi" }}
      top={
        <>
          <Link className="badge" href={`/komandas/${f.clubId}`}>
            {f.club}
          </Link>
          <span className="label">{SPORTS[f.sport]}</span>
          <span className="status">{wName(f.w)}</span>
        </>
      }
      title={f.n}
      sub={<Photo src={f.photo} tone="dark" className="phead-ph" />}
      lines={[
        <>
          <Flag c={f.c} /> {COUNTRY[f.c]}, {f.age} {plural(f.age, "gads", "gadi")}
        </>,
        <>Treneris: {f.coach}</>,
      ]}
      cta={<SaveButton k="f" id={f.id} variant="gold" />}
      below={<RecordBand x={f} />}
    />
  );
}

/** "Nākamā cīņa": the upcoming bout as an event row that opens the bout page. */
export function NextFight({ d, f, x }: { d: Demo; f: Fighter; x: Hist }) {
  const { e, i } = x;
  const m = matchupOf(d, { ...x.bt, r: f.id, b: x.op });
  return (
    <section className="sec" aria-labelledby={`next-${e.id}`}>
      <h2 className="sec-title" id={`next-${e.id}`}>
        Nākamā cīņa
      </h2>
      <div className="ev ev-row">
        <Link className="ev-a" href={`/sacensibas/${e.id}/${i}`}>
          <DateBlock e={e} />
          <span className="ev-txt">
            <b className="ev-name">
              {m ? (
                <>
                  {m[0]} <span className="vs">vs</span> {m[1]}
                </>
              ) : (
                d.nm(x.op)
              )}
            </b>
            <small>
              {e.n} • {dayTime(e)}
            </small>
            <small>
              {e.venue}, {e.city}
            </small>
          </span>
          <span className="ev-main">
            <small className="label">{i === 0 && !e.bracket ? "Galvenā cīņa" : "Cīņa"}</small>
            <b>{wName(x.bt.w)}</b>
          </span>
          <span className="ev-st">
            <span className="label">{SPORTS[e.sport]}</span>
            <Status s={statusOf(d, e)} />
          </span>
        </Link>
      </div>
    </section>
  );
}

export function FighterFacts({ f, streak }: { f: Fighter; streak: string }) {
  const t = f.rec[0] || 1;
  const meth: [string, "KO" | "SUB" | "DEC"][] = [
    ["KO / TKO", "KO"],
    ...(f.sport === "mma" ? [["Padošanās", "SUB"] as [string, "SUB"]] : []),
    ["Tiesnešu lēmums", "DEC"],
  ];
  return (
    <div className="two">
      <section className="sec" aria-labelledby="dati-t">
        <h2 className="sec-title" id="dati-t">
          Dati
        </h2>
        <dl className="facts">
          <div>
            <dt className="label">Augums</dt>
            <dd>{f.h} cm</dd>
          </div>
          <div>
            <dt className="label">Roku vēziens</dt>
            <dd>{f.reach} cm</dd>
          </div>
          <div>
            <dt className="label">Stāja</dt>
            <dd>{f.stance}</dd>
          </div>
          <div>
            <dt className="label">Sērija</dt>
            <dd>{streak}</dd>
          </div>
        </dl>
      </section>
      <section className="sec" aria-labelledby="veidi-t">
        <h2 className="sec-title" id="veidi-t">
          Uzvaru veidi
        </h2>
        <div className="bars">
          {meth.map(([l, k]) => (
            <div className="bar-row" key={k}>
              <span>{l}</span>
              <span className="track" aria-hidden="true">
                <i style={{ width: `${Math.round((f.wm[k] / t) * 100)}%` }} />
              </span>
              <b className="num">{f.wm[k]}</b>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function HistoryList({
  d,
  xs,
  lead,
}: {
  d: Demo;
  xs: (Hist & { f?: Fighter })[];
  lead?: boolean;
}) {
  return (
    <div className="hlist">
      {xs.map((x) => (
        <HistRow key={`${x.e.id}-${x.i}-${x.side}`} d={d} x={x} lead={lead ? x.f?.n : undefined} />
      ))}
    </div>
  );
}
