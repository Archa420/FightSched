"use server";

import { redirect } from "next/navigation";
import { keep, text, type FormState } from "@/lib/admin/form";
import { errorText, requireCoach } from "@/lib/admin/session";
import { supabaseServer } from "@/lib/supabase/server";

export type Check = { blocking: string[]; warnings: string[] };

type Pick = { fighter: string; event: string; weightClass: string; bout?: string; corner?: string };

/** The database's own check (registration_check): what blocks the registration, what warns. */
export async function checkRegistration(p: Pick): Promise<Check> {
  await requireCoach();
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc("registration_check", {
    p_fighter: p.fighter,
    p_event: p.event,
    p_weight_class: p.weightClass || null,
    p_bout: p.bout || null,
    p_corner: p.bout ? p.corner || null : null,
  });
  if (error) return { blocking: [errorText(error)], warnings: [] };
  return data as Check;
}

export async function createRegistration(_: FormState, fd: FormData): Promise<FormState> {
  await requireCoach();
  const fields = keep(fd, "fighter", "event", "weight_class", "bout", "note");
  const [boutId, corner] = fields.bout ? fields.bout.split(":") : [null, null];
  if (!fields.fighter || !fields.event || !fields.weight_class)
    return { error: "Izvēlieties cīkstoni, pasākumu un svara kategoriju.", fields };
  const sb = await supabaseServer();
  // Status, owner, club and warnings are set by the database, whatever is sent.
  const { error } = await sb.from("registrations").insert({
    fighter_id: fields.fighter,
    event_id: fields.event,
    weight_class_id: fields.weight_class,
    bout_id: boutId,
    corner,
    note: fields.note || null,
  });
  if (error) {
    return {
      error:
        error.code === "23505" ? "Šis cīkstonis jau ir pieteikts šim pasākumam." : errorText(error),
      fields,
    };
  }
  redirect("/admin/pieteikumi?zina=pieteikts");
}

export async function withdrawRegistration(_: FormState, fd: FormData): Promise<FormState> {
  const s = await requireCoach();
  const sb = await supabaseServer();
  const { data, error } = await sb
    .from("registrations")
    .update({ status: "withdrawn" })
    .eq("id", text(fd, "id"))
    .eq("coach_user_id", s.userId)
    .eq("status", "pending")
    .select("id");
  if (error) return { error: errorText(error) };
  if (!data?.length) return { error: "Atsaukt var tikai pieteikumu, kas vēl gaida lēmumu." };
  return { ok: "Atsaukts." };
}
