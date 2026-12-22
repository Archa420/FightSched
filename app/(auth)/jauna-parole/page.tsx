import type { Metadata } from "next";
import { NewPasswordForm } from "@/components/admin/AuthForms";
import { NotConfigured } from "@/components/admin/NotConfigured";
import { supabaseConfigured } from "@/lib/admin/session";

export const metadata: Metadata = { title: "Jauna parole" };

export default function NewPasswordPage() {
  return (
    <>
      <h1>Jauna parole</h1>
      <p className="lead">Ievadiet jauno paroli.</p>
      {supabaseConfigured() ? <NewPasswordForm /> : <NotConfigured />}
    </>
  );
}
