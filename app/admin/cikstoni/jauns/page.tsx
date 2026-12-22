import type { Metadata } from "next";
import { Suspense } from "react";
import { FighterForm } from "@/components/admin/FighterForm";
import { AdminHead, Loading } from "@/components/admin/Page";
import { clubOptions, weightClasses } from "@/lib/admin/data";
import { requireCoach } from "@/lib/admin/session";

export const metadata: Metadata = { title: "Jauns cīkstonis" };

export default function NewFighterPage() {
  return (
    <>
      <AdminHead title="Jauns cīkstonis" />
      <Suspense fallback={<Loading />}>
        <NewFighter />
      </Suspense>
    </>
  );
}

async function NewFighter() {
  await requireCoach();
  const [classes, clubs] = await Promise.all([weightClasses(), clubOptions()]);
  return <FighterForm classes={classes} clubs={clubs} />;
}
