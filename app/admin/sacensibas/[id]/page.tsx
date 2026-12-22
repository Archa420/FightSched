import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { BoutEditor } from "@/components/admin/BoutEditor";
import { EventForm } from "@/components/admin/EventForm";
import { Moderators } from "@/components/admin/Moderators";
import { AdminHead, Empty, Loading } from "@/components/admin/Page";
import { CORNER, ageText, kg } from "@/lib/admin/fmt";
import {
  ageGroups,
  cornerCandidates,
  eventBouts,
  eventModerators,
  fedEvents,
  fedRegistrations,
  officialsFor,
  venues,
  weightClasses,
} from "@/lib/admin/data";
import { myFederations } from "@/lib/admin/federations";
import { requireFederation } from "@/lib/admin/session";
import { getNow } from "@/lib/data/now";

export const metadata: Metadata = { title: "Pasākums" };

export default function EventPage({ params, searchParams }: PageProps<"/admin/sacensibas/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <EventEdit params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function EventEdit({
  params,
  searchParams,
}: Pick<PageProps<"/admin/sacensibas/[id]">, "params" | "searchParams">) {
  const s = await requireFederation();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [[event], feds, classes, groups, places, accepted, pending, now] = await Promise.all([
    fedEvents(s, id),
    myFederations(s),
    weightClasses(),
    ageGroups(),
    venues(),
    fedRegistrations(s, { status: "accepted", eventId: id }),
    fedRegistrations(s, { status: "pending", eventId: id }),
    getNow(),
  ]);
  if (!event) notFound();
  const fightNight = event.type === "fight_night";
  const [bouts, candidates, officials, moderators] = await Promise.all([
    eventBouts(event.id),
    fightNight ? cornerCandidates(event.id, event.sport) : Promise.resolve([]),
    fightNight ? officialsFor(event.organization_id) : Promise.resolve([]),
    eventModerators(event.id),
  ]);
  const isPublic = ["published", "live", "finished"].includes(event.status);
  return (
    <>
      <AdminHead title={event.name}>
        {pending.length > 0 && (
          <ButtonLink variant="black" href={`/admin?pasakums=${event.id}`}>
            Gaida apstiprinājumu: {pending.length}
          </ButtonLink>
        )}
        {isPublic && (
          <ButtonLink variant="outline" href={`/sacensibas/${event.slug}`}>
            Publiskā lapa
          </ButtonLink>
        )}
        {isPublic && bouts.length > 0 && (
          <ButtonLink variant="gold" href={`/admin/sacensibas/${event.id}/tiesraide`}>
            Tiešraide
          </ButtonLink>
        )}
      </AdminHead>
      <nav className="adm-tabs" aria-label="Pasākuma sadaļas">
        <a href="#pamatinfo">Pamatinfo</a>
        <a href="#cinas">Cīņas ({bouts.length})</a>
        <a href="#dalibnieki">Dalībnieki ({accepted.length})</a>
        <a href="#moderatori">Moderatori ({moderators.filter((m) => !m.pending).length})</a>
      </nav>
      {sp.zina === "saglabats" && (
        <p className="adm-ok" style={{ marginBottom: 16 }}>
          Saglabāts.
        </p>
      )}

      <h2 className="adm-h2" id="pamatinfo">
        Pamatinfo
      </h2>
      <EventForm
        event={event}
        federations={feds}
        classes={classes}
        ageGroups={groups}
        venues={places}
      />

      <h2 className="adm-h2" id="cinas">
        Cīņas
      </h2>
      {fightNight ? (
        <BoutEditor
          event={{ id: event.id, sport: event.sport, organization_id: event.organization_id }}
          bouts={bouts}
          candidates={candidates}
          officials={officials}
          classes={classes}
        />
      ) : (
        <Empty>Turnīra cīņas veido turnīra tabula: tās redaktors būs atsevišķi.</Empty>
      )}

      <h2 className="adm-h2" id="dalibnieki">
        Dalībnieki ({accepted.length})
      </h2>
      <div className="adm-list">
        {accepted.length === 0 && <Empty>Vēl nav apstiprinātu dalībnieku.</Empty>}
        {accepted.map((r) => (
          <div className="adm-row" key={r.id}>
            <div className="main">
              <div className="name">
                {r.fighter?.status === "approved" ? (
                  <Link href={`/cikstoni/${r.fighter.slug}`}>{r.fighter.full_name}</Link>
                ) : (
                  r.fighter?.full_name
                )}
              </div>
              <div className="meta">
                {[
                  r.weight_class?.name,
                  ageText(r.birth_date, now, event.starts_at),
                  kg(r.fighter?.weight_kg),
                  r.fighter?.club?.name,
                  r.coach && `treneris ${r.coach}`,
                  r.bout && r.corner && `${r.bout.position + 1}. cīņa, ${CORNER[r.corner]}`,
                ]
                  .filter(Boolean)
                  .join(" • ")}
              </div>
            </div>
          </div>
        ))}
      </div>

      <h2 className="adm-h2" id="moderatori">
        Moderatori
      </h2>
      <Moderators eventId={event.id} list={moderators} />
    </>
  );
}
