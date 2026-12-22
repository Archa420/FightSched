import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "@/components/admin/AuthForms";
import { NotConfigured } from "@/components/admin/NotConfigured";
import { safeNext } from "@/lib/admin/form";
import { supabaseConfigured } from "@/lib/admin/session";

export const metadata: Metadata = { title: "Pieslēgties" };

const NOTICES: Record<string, string> = {
  apstiprinats: "E-pasts apstiprināts. Pieslēdzieties.",
  izrakstijies: "Jūs izrakstījāties.",
  saite: "Saite ir novecojusi vai jau izmantota. Pieslēdzieties vai pieprasiet jaunu.",
};

export default function LoginPage({ searchParams }: PageProps<"/pieslegties">) {
  return (
    <>
      <h1>Pieslēgties</h1>
      <p className="lead">Treneriem un federācijām.</p>
      {supabaseConfigured() ? (
        <Suspense fallback={null}>
          <Form searchParams={searchParams} />
        </Suspense>
      ) : (
        <NotConfigured />
      )}
      <p className="auth-links">
        <Link href="/registreties">Esat treneris? Reģistrējieties</Link>
        <Link href="/aizmirsu-paroli">Aizmirsāt paroli?</Link>
        <Link href="/">Atpakaļ uz kalendāru</Link>
      </p>
    </>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/pieslegties">["searchParams"] }) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return <LoginForm next={safeNext(one(sp.next))} notice={NOTICES[one(sp.zina) ?? ""]} />;
}
