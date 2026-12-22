import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LiveBoard } from "@/components/admin/LiveBoard";
import { AdminHead, Empty, Loading } from "@/components/admin/Page";
import { eventBouts, liveEvent } from "@/lib/admin/data";
import { requireModerator } from "@/lib/admin/session";

export const metadata: Metadata = { title: "Tiešraide" };

export default function LivePage({ params }: PageProps<"/admin/sacensibas/[id]/tiesraide">) {
  return (
    <Suspense fallback={<Loading />}>
      <Board params={params} />
    </Suspense>
  );
}

async function Board({ params }: Pick<PageProps<"/admin/sacensibas/[id]/tiesraide">, "params">) {
  const { id } = await params;
  await requireModerator(id);
  const [event, bouts] = await Promise.all([liveEvent(id), eventBouts(id)]);
  if (!event) notFound();
  return (
    <>
      <AdminHead title={`Tiešraide: ${event.name}`} />
      {bouts.length === 0 ? (
        <Empty>Šim pasākumam vēl nav cīņu.</Empty>
      ) : (
        <LiveBoard event={event} bouts={bouts} />
      )}
    </>
  );
}
