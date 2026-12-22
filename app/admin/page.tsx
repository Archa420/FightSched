import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Decide } from "@/components/admin/Decide";
import { AdminHead, Empty, Loading } from "@/components/admin/Page";
import { CORNER, ageText, kg, when } from "@/lib/admin/fmt";
import {
  fedEvents,
  fedRegistrations,
  pendingClubs,
  pendingCoaches,
  weightClasses,
} from "@/lib/admin/data";
import { onlyModerator, requireSession } from "@/lib/admin/session";
import { SPORTS } from "@/lib/data/labels";
import { getNow } from "@/lib/data/now";

export const metadata: Metadata = { title: "Gaida apstiprinājumu" };

export default function InboxPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<Loading />}>
      <Inbox searchParams={searchParams} />
    </Suspense>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;

async function Inbox({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  const s = await requireSession();
  // Coaches start at their fighters; the menu takes a federation admin here.
  if (onlyModerator(s)) redirect("/admin/tiesraide");
  if (!s.isAdmin && s.fedIds.length === 0) redirect("/admin/cikstoni");

  const sp = await searchParams;
  const eventId = one(sp.pasakums);
  const weightClassId = one(sp.kategorija);
  const [now, coaches, clubs, regs, events, classes] = await Promise.all([
    getNow(),
    pendingCoaches(s),
    pendingClubs(s),
    fedRegistrations(s, { status: "pending", eventId, weightClassId }),
    fedEvents(s),
    weightClasses(),
  ]);
  const usedSports = new Set(events.map((e) => e.sport));

  return (
    <>
      <AdminHead title="Gaida apstiprinājumu" />

      {(coaches.length > 0 || clubs.length > 0) && (
        <>
          <h2 className="adm-h2">Jauni treneri un klubi</h2>
          <div className="adm-list">
            {coaches.map((c) => (
              <div className="adm-row" key={c.id}>
                <div className="main">
                  <div className="name">{c.name}</div>
                  <div className="meta">
                    Treneris • {c.org?.name} • reģistrējās {when(c.created_at)}
                  </div>
                </div>
                <div className="acts">
                  <Decide kind="coach" id={c.id} />
                </div>
              </div>
            ))}
            {clubs.map((c) => (
              <div className="adm-row" key={c.id}>
                <div className="main">
                  <div className="name">{c.name}</div>
                  <div className="meta">Jauns klubs • {c.org?.name}</div>
                </div>
                <div className="acts">
                  <Decide kind="club" id={c.id} />
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <h2 className="adm-h2">Pieteikumi</h2>
      <form className="adm-filters" method="get">
        <label className="select">
          <select name="pasakums" defaultValue={eventId ?? ""} aria-label="Pasākums">
            <option value="">Visi pasākumi</option>
            {events.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </label>
        <label className="select">
          <select
            name="kategorija"
            defaultValue={weightClassId ?? ""}
            aria-label="Svara kategorija"
          >
            <option value="">Visas kategorijas</option>
            {classes
              .filter((c) => usedSports.size === 0 || usedSports.has(c.sport))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {SPORTS[c.sport]} • {c.name}
                </option>
              ))}
          </select>
        </label>
        <button className="btn btn-black" type="submit">
          Rādīt
        </button>
        {(eventId || weightClassId) && (
          <Link className="btn btn-outline" href="/admin">
            Notīrīt
          </Link>
        )}
      </form>

      <div className="adm-list">
        {regs.length === 0 && <Empty>Nav pieteikumu, kas gaida lēmumu.</Empty>}
        {regs.map((r) => (
          <div className="adm-row" key={r.id}>
            <div className="main">
              <div className="name">{r.fighter?.full_name}</div>
              <div className="meta">
                {[
                  ageText(r.birth_date, now, r.event?.starts_at),
                  kg(r.fighter?.weight_kg),
                  r.weight_class?.name,
                  r.fighter?.club?.name,
                  r.coach && `treneris ${r.coach}`,
                ]
                  .filter(Boolean)
                  .join(" • ")}
              </div>
              <div className="meta">
                {r.event?.name}
                {r.event && ` • ${when(r.event.starts_at)}`}
                {r.bout && r.corner && ` • ${r.bout.position + 1}. cīņa, ${CORNER[r.corner]}`}
              </div>
              {r.note && <div className="meta">Piezīme: {r.note}</div>}
              {r.warnings.length > 0 && (
                <div className="adm-warn" style={{ marginTop: 8 }}>
                  <strong>Brīdinājumi</strong>
                  <ul>
                    {r.warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <div className="acts">
              <Decide kind="registration" id={r.id} />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
