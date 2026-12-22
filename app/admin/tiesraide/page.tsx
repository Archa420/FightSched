import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminHead, Empty, Loading } from "@/components/admin/Page";
import { EVENT_STATUS, when } from "@/lib/admin/fmt";
import { liveEvents } from "@/lib/admin/data";
import { requireSession } from "@/lib/admin/session";

export const metadata: Metadata = { title: "Tiešraide" };

export default function LiveListPage() {
  return (
    <>
      <AdminHead title="Tiešraide" />
      <Suspense fallback={<Loading />}>
        <Events />
      </Suspense>
    </>
  );
}

async function Events() {
  const s = await requireSession();
  const events = await liveEvents(s);
  return (
    <div className="adm-list">
      {events.length === 0 && <Empty>Nav publicētu pasākumu, ko jūs varētu vadīt.</Empty>}
      {events.map((e) => (
        <div className="adm-row" key={e.id}>
          <div className="main">
            <div className="name">
              <Link href={`/admin/sacensibas/${e.id}/tiesraide`}>{e.name}</Link>
            </div>
            <div className="meta">
              {when(e.starts_at)} • {EVENT_STATUS[e.status as keyof typeof EVENT_STATUS]}
            </div>
          </div>
          <div className="acts">
            <Link className="btn btn-gold sm" href={`/admin/sacensibas/${e.id}/tiesraide`}>
              Atvērt
            </Link>
          </div>
        </div>
      ))}
    </div>
  );
}
