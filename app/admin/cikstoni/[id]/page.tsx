import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DeleteFighter, FighterForm } from "@/components/admin/FighterForm";
import { AdminHead, Empty, Loading } from "@/components/admin/Page";
import { when } from "@/lib/admin/fmt";
import { clubOptions, fighterHistory, myFighters, weightClasses } from "@/lib/admin/data";
import { requireCoach } from "@/lib/admin/session";

export const metadata: Metadata = { title: "Cīkstonis" };

const OUTCOME = { U: "Uzvara", Z: "Zaudējums", N: "Neizšķirts" } as const;

export default function EditFighterPage({ params }: PageProps<"/admin/cikstoni/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <EditFighter params={params} />
    </Suspense>
  );
}

async function EditFighter({ params }: { params: PageProps<"/admin/cikstoni/[id]">["params"] }) {
  const s = await requireCoach();
  const { id } = await params;
  const [[fighter], classes, clubs, history] = await Promise.all([
    myFighters(s, id),
    weightClasses(),
    clubOptions(),
    fighterHistory(id),
  ]);
  if (!fighter) notFound();
  const rec = fighter.record ?? { wins: 0, losses: 0, draws: 0 };
  return (
    <>
      <AdminHead title={fighter.full_name}>
        <DeleteFighter id={fighter.id} name={fighter.full_name} />
      </AdminHead>
      <FighterForm fighter={fighter} classes={classes} clubs={clubs} />

      <h2 className="adm-h2">
        Rekords {rec.wins}-{rec.losses}-{rec.draws}
      </h2>
      <p className="muted">Rekords un vēsture veidojas automātiski no cīņām šajā kalendārā.</p>
      <div className="adm-list" style={{ marginTop: 12 }}>
        {history.length === 0 && <Empty>Vēl nav nevienas cīņas.</Empty>}
        {history.map((h) => (
          <div className="adm-row" key={h.bout_id}>
            <div className="main">
              <div className="name">{h.outcome ? OUTCOME[h.outcome] : "Bez rezultāta"}</div>
              <div className="meta">
                {h.event ? <Link href={`/sacensibas/${h.event.slug}`}>{h.event.name}</Link> : null}
                {` • ${when(h.starts_at)}`}
                {h.method && ` • ${h.method}`}
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
