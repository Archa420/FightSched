import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getData } from "@/lib/data/source";
import { LiveRefresh } from "@/components/live/LiveRefresh";
import { BoutHeader, BoutScores, FormColumns, TaleOfTape } from "@/components/bout/BoutPage";

export default function BoutPage({ params }: PageProps<"/sacensibas/[id]/[bout]">) {
  return (
    <Suspense fallback={<div className="ehead dark" style={{ minHeight: 420 }} />}>
      <Bout params={params} />
    </Suspense>
  );
}

async function Bout({ params }: { params: PageProps<"/sacensibas/[id]/[bout]">["params"] }) {
  const { id, bout } = await params;
  const d = await getData();
  // Only plain indexes ("0", "12"): "1e0" or " 1" are not bouts.
  const x = /^\d+$/.test(bout) ? d.parseKey(`${id}-${bout}`) : null;
  if (!x) notFound();
  const { e, i } = x;
  return (
    <>
      <BoutHeader d={d} e={e} i={i} />
      <div className="wrap">
        <BoutScores d={d} e={e} i={i} />
        <TaleOfTape d={d} e={e} i={i} />
        <FormColumns d={d} e={e} i={i} />
      </div>
      {process.env.DATA_SOURCE === "db" && d.daysTo(e.date) >= -1 && d.daysTo(e.date) <= 0 && (
        <LiveRefresh slugs={[e.id]} live={d.isLive(e)} />
      )}
    </>
  );
}
