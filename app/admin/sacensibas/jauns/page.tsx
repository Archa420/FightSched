import type { Metadata } from "next";
import { Suspense } from "react";
import { EventForm } from "@/components/admin/EventForm";
import { AdminHead, Loading } from "@/components/admin/Page";
import { ageGroups, venues, weightClasses } from "@/lib/admin/data";
import { myFederations } from "@/lib/admin/federations";
import { requireFederation } from "@/lib/admin/session";

export const metadata: Metadata = { title: "Jauns pasākums" };

export default function NewEventPage() {
  return (
    <>
      <AdminHead title="Jauns pasākums" />
      <Suspense fallback={<Loading />}>
        <NewEvent />
      </Suspense>
    </>
  );
}

async function NewEvent() {
  const s = await requireFederation();
  const [feds, classes, groups, places] = await Promise.all([
    myFederations(s),
    weightClasses(),
    ageGroups(),
    venues(),
  ]);
  return <EventForm federations={feds} classes={classes} ageGroups={groups} venues={places} />;
}
