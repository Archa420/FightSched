"use server";

import { updateTag } from "next/cache";
import { FEDERATIONS_TAG } from "@/lib/admin/public";
import { text, type FormState } from "@/lib/admin/form";
import { errorText, requireAdmin } from "@/lib/admin/session";
import { supabaseServer } from "@/lib/supabase/server";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const how = (email: string) =>
  `Ielūgums ${email} izveidots. Palūdziet viņu reģistrēties lapā /registreties ar šo e-pastu un atzīmēt „Mani ielūdza kā federācijas administratoru”. Pēc e-pasta apstiprināšanas viņš būs federācijas admins.`;

async function invite(orgId: string, email: string): Promise<FormState> {
  const sb = await supabaseServer();
  const { error } = await sb
    .from("invites")
    .insert({ email, role: "organizer", organization_id: orgId });
  if (error) return { error: errorText(error) };
  return { ok: how(email) };
}

export async function createFederation(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const name = text(fd, "name");
  const country = text(fd, "country") || "LV";
  const email = text(fd, "email");
  const fields = { name, country, email };
  if (!name) return { error: "Ievadiet federācijas nosaukumu.", fields };
  if (email && !EMAIL.test(email)) return { error: "Ievadiet derīgu e-pastu.", fields };
  const sb = await supabaseServer();
  const { data, error } = await sb
    .from("organizations")
    .insert({ name, country, kind: "federation", status: "approved" })
    .select("id")
    .single();
  if (error || !data) return { error: errorText(error), fields };
  updateTag(FEDERATIONS_TAG);
  if (!email) return { ok: `Federācija „${name}” izveidota.` };
  const res = await invite(data.id, email);
  return res.error ? { error: `Federācija izveidota, bet ielūgums neizdevās: ${res.error}` } : res;
}

export async function inviteAdmin(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const email = text(fd, "email");
  if (!EMAIL.test(email)) return { error: "Ievadiet derīgu e-pastu." };
  return invite(text(fd, "organization_id"), email);
}
