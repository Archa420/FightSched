import type { Metadata } from "next";
import Link from "next/link";
import { SignupForm } from "@/components/admin/AuthForms";
import { NotConfigured } from "@/components/admin/NotConfigured";
import { listFederations } from "@/lib/admin/public";
import { supabaseConfigured } from "@/lib/admin/session";

export const metadata: Metadata = { title: "Reģistrēties" };

export default async function SignupPage() {
  return (
    <>
      <h1>Reģistrēties</h1>
      <p className="lead">
        Treneriem: pēc reģistrācijas jūsu federācija apstiprinās kontu, un tad varēsiet pievienot
        cīkstoņus un pieteikt tos sacensībām.
      </p>
      {supabaseConfigured() ? (
        <SignupForm federations={await listFederations()} />
      ) : (
        <NotConfigured />
      )}
      <p className="auth-links">
        <Link href="/pieslegties">Jau ir konts? Pieslēgties</Link>
      </p>
    </>
  );
}
