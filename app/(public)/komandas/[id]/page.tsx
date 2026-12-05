import { notFound } from "next/navigation";
import { Suspense } from "react";
import { COUNTRY, SPORTS } from "@/lib/data";
import { getData } from "@/lib/data/source";
import { fighterCount, plural } from "@/lib/domain/format";
import { Empty } from "@/components/ui/Bits";
import { PageHead } from "@/components/ui/PageHead";
import { FighterTable } from "@/components/fighters/FighterTable";
import { HistoryList, RecordBand } from "@/components/fighters/FighterPage";
import { fighterRow } from "@/components/fighters/rows";

export default function TeamPage({ params }: PageProps<"/komandas/[id]">) {
  return (
    <Suspense fallback={<div className="ehead dark" style={{ minHeight: 420 }} />}>
      <Team params={params} />
    </Suspense>
  );
}

async function Team({ params }: { params: PageProps<"/komandas/[id]">["params"] }) {
  const { id } = await params;
  const d = await getData();
  const p = d.teamPage(id);
  if (!p) notFound();
  const { c, members, results } = p;
  return (
    <>
      <PageHead
        back={{ href: "/komandas", label: "Komandas" }}
        top={
          <>
            <span className="badge">{c.countries.map((x) => COUNTRY[x]).join(", ")}</span>
            <span className="label">{c.sports.length > 1 ? "Klubs" : SPORTS[c.sports[0]]}</span>
            <span className="status">{c.sports.map((k) => SPORTS[k]).join(", ")}</span>
          </>
        }
        title={c.n}
        lines={[
          <>
            {plural(c.coaches.length, "Treneris", "Treneri")}: {c.coaches.join(", ")}
          </>,
          fighterCount(c.members.length),
        ]}
        below={<RecordBand x={c} />}
      />
      <div className="wrap">
        <section className="sec" aria-labelledby="mem-t">
          <h2 className="sec-title" id="mem-t">
            Cīkstoņi
          </h2>
          <FighterTable rows={members.map(fighterRow)} />
        </section>
        <section className="sec" aria-labelledby="tres-t">
          <h2 className="sec-title" id="tres-t">
            Pēdējie rezultāti
          </h2>
          {results.length ? (
            <HistoryList d={d} xs={results.slice(0, 8)} lead />
          ) : (
            <Empty>Vēl nav rezultātu</Empty>
          )}
        </section>
      </div>
    </>
  );
}
