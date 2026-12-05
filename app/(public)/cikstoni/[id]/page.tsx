import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getData } from "@/lib/data/source";
import { Empty } from "@/components/ui/Bits";
import {
  FighterFacts,
  FighterHeader,
  HistoryList,
  NextFight,
  streakText,
} from "@/components/fighters/FighterPage";

export default function FighterPage({ params }: PageProps<"/cikstoni/[id]">) {
  return (
    <Suspense fallback={<div className="ehead dark" style={{ minHeight: 420 }} />}>
      <Fighter params={params} />
    </Suspense>
  );
}

async function Fighter({ params }: { params: PageProps<"/cikstoni/[id]">["params"] }) {
  const { id } = await params;
  const d = await getData();
  const p = d.fighterPage(id);
  if (!p) notFound();
  const { f, up, past, streak } = p;
  return (
    <>
      <FighterHeader f={f} />
      <div className="wrap">
        {up.map((x) => (
          <NextFight key={`${x.e.id}-${x.i}`} d={d} f={f} x={x} />
        ))}
        <FighterFacts f={f} streak={streakText(streak)} />
        <section className="sec" aria-labelledby="hist-t">
          <h2 className="sec-title" id="hist-t">
            Cīņu vēsture
          </h2>
          {past.length ? <HistoryList d={d} xs={past} /> : <Empty>Vēl nav cīņu</Empty>}
        </section>
      </div>
    </>
  );
}
