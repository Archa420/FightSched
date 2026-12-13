"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";
import { keep, safeNext, text, type FormState } from "@/lib/admin/form";

async function siteUrl(): Promise<string> {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  const h = await headers();
  return h.get("origin") ?? `http://${h.get("host") ?? "localhost:3000"}`;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function signIn(_: FormState, fd: FormData): Promise<FormState> {
  const email = text(fd, "email");
  const password = String(fd.get("password") ?? "");
  if (!EMAIL.test(email) || !password)
    return { error: "Ievadiet e-pastu un paroli.", fields: { email } };
  const sb = await supabaseServer();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) {
    const msg = /confirm/i.test(error.message)
      ? "E-pasts vēl nav apstiprināts: atveriet saiti, ko nosūtījām."
      : "Nepareizs e-pasts vai parole.";
    return { error: msg, fields: { email } };
  }
  redirect(safeNext(text(fd, "next")));
}

export async function signUp(_: FormState, fd: FormData): Promise<FormState> {
  const fields = keep(fd, "first_name", "last_name", "email", "organization_id", "invited");
  const { first_name, last_name, email, organization_id } = fields;
  const invited = fields.invited === "on";
  const password = String(fd.get("password") ?? "");
  if (!first_name || !last_name) return { error: "Ievadiet vārdu un uzvārdu.", fields };
  if (!EMAIL.test(email)) return { error: "Ievadiet derīgu e-pastu.", fields };
  if (password.length < 8) return { error: "Parolei jābūt vismaz 8 rakstzīmes garai.", fields };
  if (!invited && !organization_id) return { error: "Izvēlieties savu federāciju.", fields };

  const sb = await supabaseServer();
  const { data, error } = await sb.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${await siteUrl()}/auth/confirm?next=/admin`,
      // The database trigger reads these. Only "coach" is honoured: other roles come by invite.
      data: {
        full_name: `${first_name} ${last_name}`,
        ...(invited ? {} : { role: "coach", organization_id }),
      },
    },
  });
  if (error) {
    const msg = /registered|exists/i.test(error.message)
      ? "Šis e-pasts jau ir reģistrēts. Pieslēdzieties."
      : /password/i.test(error.message)
        ? "Parole ir par vāju."
        : "Neizdevās reģistrēties. Mēģiniet vēlreiz.";
    return { error: msg, fields };
  }
  if (data.session) redirect("/admin");
  return {
    ok: "Gandrīz gatavs: atveriet saiti, ko nosūtījām uz jūsu e-pastu, lai apstiprinātu kontu.",
  };
}

export async function forgotPassword(_: FormState, fd: FormData): Promise<FormState> {
  const email = text(fd, "email");
  if (!EMAIL.test(email)) return { error: "Ievadiet derīgu e-pastu.", fields: { email } };
  const sb = await supabaseServer();
  await sb.auth.resetPasswordForEmail(email, {
    redirectTo: `${await siteUrl()}/auth/confirm?next=/jauna-parole`,
  });
  // The same answer whether or not the address exists.
  return { ok: "Ja šis e-pasts ir reģistrēts, nosūtījām saiti jaunas paroles iestatīšanai." };
}

export async function newPassword(_: FormState, fd: FormData): Promise<FormState> {
  const password = String(fd.get("password") ?? "");
  if (password.length < 8) return { error: "Parolei jābūt vismaz 8 rakstzīmes garai." };
  if (password !== String(fd.get("password2") ?? "")) return { error: "Paroles nesakrīt." };
  const sb = await supabaseServer();
  const { error } = await sb.auth.updateUser({ password });
  if (error) return { error: "Saite ir novecojusi. Pieprasiet jaunu paroles maiņu." };
  redirect("/admin");
}
