import type { Metadata } from "next";
import { Suspense } from "react";
import { InviteForm, NewFederationForm } from "@/components/admin/FederationForms";
import { AdminHead, Empty, Loading } from "@/components/admin/Page";
import { federations } from "@/lib/admin/data";
import { requireAdmin } from "@/lib/admin/session";

export const metadata: Metadata = { title: "Federācijas" };

export default function FederationsPage() {
  return (
    <>
      <AdminHead title="Federācijas" />
      <Suspense fallback={<Loading />}>
        <Federations />
      </Suspense>
    </>
  );
}

async function Federations() {
  await requireAdmin();
  const feds = await federations();
  return (
    <>
      <div className="adm-list">
        {feds.length === 0 && <Empty>Vēl nav nevienas federācijas.</Empty>}
        {feds.map((f) => (
          <div className="adm-row" key={f.id}>
            <div className="main">
              <div className="name">{f.name}</div>
              <div className="meta">
                {f.admins.length ? `Admini: ${f.admins.join(", ")}` : "Vēl nav admina"}
                {f.invites.length > 0 && ` • ielūgti: ${f.invites.map((i) => i.email).join(", ")}`}
              </div>
            </div>
            <div className="acts">
              <InviteForm organizationId={f.id} />
            </div>
          </div>
        ))}
      </div>
      <h2 className="adm-h2">Jauna federācija</h2>
      <NewFederationForm />
    </>
  );
}
