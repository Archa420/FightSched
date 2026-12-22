import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ModeratorScoring } from "@/components/admin/ModeratorScoring";
import { AdminHead, Loading } from "@/components/admin/Page";
import { eventBouts } from "@/lib/admin/data";
import { requireModerator } from "@/lib/admin/session";

export const metadata: Metadata = { title: "Vērtēšana" };

export default function ScoringPage({
  params,
}: PageProps<"/admin/sacensibas/[id]/tiesraide/[bout]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Scoring params={params} />
    </Suspense>
  );
}

async function Scoring({
  params,
}: Pick<PageProps<"/admin/sacensibas/[id]/tiesraide/[bout]">, "params">) {
  const { id, bout: boutId } = await params;
  await requireModerator(id);
  const bout = (await eventBouts(id)).find((b) => b.id === boutId);
  if (!bout) notFound();
  return (
    <>
      <AdminHead title={`${bout.position + 1}. cīņa: vērtēšana`} />
      {bout.judges.length === 0 ? (
        <p className="adm-warn">
          Šai cīņai nav piesaistītu tiesnešu: pievienojiet tos sadaļā Cīņas.
        </p>
      ) : (
        <ModeratorScoring eventId={id} bout={bout} />
      )}
    </>
  );
}
