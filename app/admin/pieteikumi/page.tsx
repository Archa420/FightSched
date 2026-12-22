import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Withdraw } from "@/components/admin/RegisterFlow";
import { AdminHead, Empty, Loading } from "@/components/admin/Page";
import { CORNER, when } from "@/lib/admin/fmt";
import { myRegistrations } from "@/lib/admin/data";
import { requireCoach } from "@/lib/admin/session";
import { REG_STATUS } from "@/lib/data/labels";

export const metadata: Metadata = { title: "Mani pieteikumi" };

export default function RegistrationsPage({ searchParams }: PageProps<"/admin/pieteikumi">) {
  return (
    <>
      <AdminHead title="Mani pieteikumi">
        <ButtonLink variant="gold" href="/admin/pieteikumi/jauns">
          Pieteikt cīkstoni
        </ButtonLink>
      </AdminHead>
      <Suspense fallback={<Loading />}>
        <Registrations searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Registrations({
  searchParams,
}: {
  searchParams: PageProps<"/admin/pieteikumi">["searchParams"];
}) {
  const s = await requireCoach();
  const [regs, sp] = await Promise.all([myRegistrations(s), searchParams]);
  return (
    <>
      {sp.zina === "pieteikts" && (
        <p className="adm-ok" style={{ marginBottom: 16 }}>
          Pieteikums nosūtīts. Federācija to izskatīs.
        </p>
      )}
      <div className="adm-list">
        {regs.length === 0 && <Empty>Vēl nav neviena pieteikuma.</Empty>}
        {regs.map((r) => (
          <div className="adm-row" key={r.id}>
            <div className="main">
              <div className="name">{r.fighter?.full_name}</div>
              <div className="meta">
                {r.event && <Link href={`/sacensibas/${r.event.slug}`}>{r.event.name}</Link>}
                {r.event && ` • ${when(r.event.starts_at)}`}
                {r.weight_class && ` • ${r.weight_class.name}`}
                {r.bout && r.corner && ` • ${r.bout.position + 1}. cīņa, ${CORNER[r.corner]}`}
              </div>
              {r.status === "declined" && r.reason && (
                <div className="adm-err" style={{ marginTop: 8 }}>
                  Noraidījuma iemesls: {r.reason}
                </div>
              )}
              {r.status === "pending" && r.warnings.length > 0 && (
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
              <span className={`adm-badge ${r.status}`}>{REG_STATUS[r.status]}</span>
              {r.status === "pending" && <Withdraw id={r.id} />}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
