import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { AdminHead, Empty, Loading } from "@/components/admin/Page";
import { EVENT_STATUS, when } from "@/lib/admin/fmt";
import { fedEvents, fedRegistrations } from "@/lib/admin/data";
import { requireFederation } from "@/lib/admin/session";
import { SPORTS } from "@/lib/data/labels";

export const metadata: Metadata = { title: "Sacensības" };

export default function EventsPage() {
  return (
    <>
      <AdminHead title="Sacensības">
        <ButtonLink variant="gold" href="/admin/sacensibas/jauns">
          Jauns pasākums
        </ButtonLink>
      </AdminHead>
      <Suspense fallback={<Loading />}>
        <Events />
      </Suspense>
    </>
  );
}

async function Events() {
  const s = await requireFederation();
  const [events, pending] = await Promise.all([
    fedEvents(s),
    fedRegistrations(s, { status: "pending" }),
  ]);
  const waiting = (id: string) => pending.filter((r) => r.event?.id === id).length;
  return (
    <div className="adm-list">
      {events.length === 0 && <Empty>Vēl nav neviena pasākuma.</Empty>}
      {events.map((e) => (
        <div className="adm-row" key={e.id}>
          <div className="main">
            <div className="name">
              <Link href={`/admin/sacensibas/${e.id}`}>{e.name}</Link>
            </div>
            <div className="meta">
              {[
                when(e.starts_at),
                SPORTS[e.sport],
                e.venue && `${e.venue.name}, ${e.venue.city}`,
                e.org?.name,
              ]
                .filter(Boolean)
                .join(" • ")}
            </div>
          </div>
          <div className="acts">
            <span className={`adm-badge ${e.status === "published" ? "approved" : "withdrawn"}`}>
              {EVENT_STATUS[e.status]}
            </span>
            {waiting(e.id) > 0 && (
              <ButtonLink variant="black" className="sm" href={`/admin?pasakums=${e.id}`}>
                Gaida: {waiting(e.id)}
              </ButtonLink>
            )}
            <ButtonLink variant="outline" className="sm" href={`/admin/sacensibas/${e.id}`}>
              Labot
            </ButtonLink>
          </div>
        </div>
      ))}
    </div>
  );
}
