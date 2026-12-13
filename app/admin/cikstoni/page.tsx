import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { AdminHead, Empty, Loading } from "@/components/admin/Page";
import { ageText, kg } from "@/lib/admin/fmt";
import { myFighters, weightClasses } from "@/lib/admin/data";
import { requireCoach } from "@/lib/admin/session";
import { LEVEL, SPORTS } from "@/lib/data/labels";
import { getNow } from "@/lib/data/now";

export const metadata: Metadata = { title: "Mani cīkstoņi" };

export default function FightersPage() {
  return (
    <>
      <AdminHead title="Mani cīkstoņi">
        <ButtonLink variant="gold" href="/admin/cikstoni/jauns">
          Pievienot cīkstoni
        </ButtonLink>
      </AdminHead>
      <Suspense fallback={<Loading />}>
        <Fighters />
      </Suspense>
    </>
  );
}

async function Fighters() {
  const s = await requireCoach();
  const [now, fighters, classes] = await Promise.all([getNow(), myFighters(s), weightClasses()]);
  const className = new Map(classes.map((c) => [c.id, c.name]));
  return (
    <div className="adm-list">
      {fighters.length === 0 && (
        <Empty>Vēl nav neviena cīkstoņa. Pievienojiet pirmo, lai varētu pieteikt sacensībām.</Empty>
      )}
      {fighters.map((f) => {
        const rec = f.record ?? { wins: 0, losses: 0, draws: 0 };
        return (
          <div className="adm-row" key={f.id}>
            <div className="main">
              <div className="name">
                <Link href={`/admin/cikstoni/${f.id}`}>{f.full_name}</Link>
              </div>
              <div className="meta">
                {[
                  ageText(f.birth_date, now),
                  `${SPORTS[f.sport]}, ${LEVEL[f.level].toLowerCase()}`,
                  kg(f.weight_kg),
                  f.classes.map((c) => className.get(c.weight_class_id)).join(", "),
                ]
                  .filter(Boolean)
                  .join(" • ")}
              </div>
              <div className="meta">
                {f.club?.name}
                {f.club?.status === "pending" && " (klubs gaida apstiprinājumu)"} • Rekords{" "}
                {rec.wins}-{rec.losses}-{rec.draws} •{" "}
                {f.status === "approved" ? (
                  <Link href={`/cikstoni/${f.slug}`}>publisks profils</Link>
                ) : (
                  "nav publisks, kamēr nav apstiprināts neviens pieteikums"
                )}
              </div>
            </div>
            <div className="acts">
              <ButtonLink variant="outline" className="sm" href={`/admin/cikstoni/${f.id}`}>
                Labot
              </ButtonLink>
              <ButtonLink
                variant="black"
                className="sm"
                href={`/admin/pieteikumi/jauns?cikstonis=${f.id}`}
              >
                Pieteikt
              </ButtonLink>
            </div>
          </div>
        );
      })}
    </div>
  );
}
