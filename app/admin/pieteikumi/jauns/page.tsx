import type { Metadata } from "next";
import { Suspense } from "react";
import { RegisterFlow } from "@/components/admin/RegisterFlow";
import { AdminHead, Loading } from "@/components/admin/Page";
import { myFighters, openEvents, weightClasses } from "@/lib/admin/data";
import { requireCoach } from "@/lib/admin/session";

export const metadata: Metadata = { title: "Pieteikt cīkstoni" };

export default function NewRegistrationPage({
  searchParams,
}: PageProps<"/admin/pieteikumi/jauns">) {
  return (
    <>
      <AdminHead title="Pieteikt cīkstoni" />
      <Suspense fallback={<Loading />}>
        <NewRegistration searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function NewRegistration({
  searchParams,
}: {
  searchParams: PageProps<"/admin/pieteikumi/jauns">["searchParams"];
}) {
  const s = await requireCoach();
  const [fighters, events, classes, sp] = await Promise.all([
    myFighters(s),
    openEvents(),
    weightClasses(),
    searchParams,
  ]);
  const name = new Map(classes.map((c) => [c.id, c.name]));
  const initial = typeof sp.cikstonis === "string" ? sp.cikstonis : undefined;
  return (
    <RegisterFlow
      initialFighter={initial}
      events={events}
      fighters={fighters.map((f) => ({
        id: f.id,
        name: f.full_name,
        sport: f.sport,
        weight_kg: f.weight_kg,
        classes: f.classes.map((c) => ({
          id: c.weight_class_id,
          name: name.get(c.weight_class_id) ?? "",
        })),
      }))}
    />
  );
}
