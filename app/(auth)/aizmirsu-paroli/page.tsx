import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "@/components/admin/AuthForms";
import { NotConfigured } from "@/components/admin/NotConfigured";
import { supabaseConfigured } from "@/lib/admin/session";

export const metadata: Metadata = { title: "Aizmirsta parole" };

export default function ForgotPage() {
  return (
    <>
      <h1>Aizmirsta parole</h1>
      <p className="lead">Nosūtīsim saiti jaunas paroles iestatīšanai.</p>
      {supabaseConfigured() ? <ForgotForm /> : <NotConfigured />}
      <p className="auth-links">
        <Link href="/pieslegties">Atpakaļ uz pieslēgšanos</Link>
      </p>
    </>
  );
}
