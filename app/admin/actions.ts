"use server";

import { updateTag } from "next/cache";
import { SNAPSHOT_TAG } from "@/lib/data/source";
import { text, type FormState } from "@/lib/admin/form";
import { errorText, requireFederation } from "@/lib/admin/session";
import { supabaseServer } from "@/lib/supabase/server";

/*
 * A federation's decisions. Each action checks the session again (never trusts the page), and
 * the database checks it once more: decide_* only touch rows of the caller's own federation.
 */

export async function decideRegistration(_: FormState, fd: FormData): Promise<FormState> {
  await requireFederation();
  const accept = text(fd, "decision") === "accept";
  const reason = text(fd, "reason");
  if (!accept && !reason) return { error: "Norādiet noraidījuma iemeslu." };
  const sb = await supabaseServer();
  const { error } = await sb.rpc("decide_registration", {
    p_id: text(fd, "id"),
    p_accept: accept,
    p_reason: reason || null,
  });
  if (error) return { error: errorText(error) };
  // An accepted fighter shows on the public event page and may become public.
  updateTag(SNAPSHOT_TAG);
  return { ok: accept ? "Apstiprināts." : "Noraidīts." };
}

export async function decideCoach(_: FormState, fd: FormData): Promise<FormState> {
  await requireFederation();
  const accept = text(fd, "decision") === "accept";
  const sb = await supabaseServer();
  const { error } = await sb.rpc("decide_membership", {
    p_id: text(fd, "id"),
    p_approve: accept,
    p_reason: text(fd, "reason") || null,
  });
  if (error) return { error: errorText(error) };
  return { ok: accept ? "Treneris apstiprināts." : "Treneris noraidīts." };
}

export async function decideClub(_: FormState, fd: FormData): Promise<FormState> {
  await requireFederation();
  const accept = text(fd, "decision") === "accept";
  const sb = await supabaseServer();
  const { error } = await sb.rpc("decide_club", { p_id: text(fd, "id"), p_approve: accept });
  if (error) return { error: errorText(error) };
  updateTag(SNAPSHOT_TAG);
  return { ok: accept ? "Klubs apstiprināts." : "Klubs noraidīts." };
}
