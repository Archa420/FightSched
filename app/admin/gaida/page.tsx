import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminHead, Loading } from "@/components/admin/Page";
import { getSession } from "@/lib/admin/session";

export const metadata: Metadata = { title: "Gaida apstiprinājumu" };

export default function WaitingPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Waiting />
    </Suspense>
  );
}

async function Waiting() {
  const s = await getSession();
  if (!s) redirect("/pieslegties");
  if (s.isAdmin || s.isCoach || s.fedIds.length > 0 || s.modEventIds.length > 0) redirect("/admin");
  const coach = s.memberships.find((m) => m.role === "coach");
  return (
    <>
      <AdminHead title="Jūsu konts" />
      <div className="adm-card">
        {!coach ? (
          <p>
            Jūsu kontam vēl nav lomas. Ja jūs ielūdza kā federācijas administratoru,
            pārliecinieties, ka reģistrējāties ar to pašu e-pastu, uz kuru tika sūtīts ielūgums, un
            ka e-pasts ir apstiprināts.
          </p>
        ) : coach.status === "rejected" ? (
          <p>
            Federācija <strong>{coach.org?.name}</strong> noraidīja jūsu trenera kontu.
            {coach.reason && (
              <>
                {" "}
                Iemesls: <em>{coach.reason}</em>
              </>
            )}
          </p>
        ) : (
          <p>
            Jūsu trenera konts gaida, kad federācija <strong>{coach.org?.name}</strong> to
            apstiprinās. Pēc tam varēsiet pievienot cīkstoņus un pieteikt tos sacensībām.
          </p>
        )}
      </div>
    </>
  );
}
