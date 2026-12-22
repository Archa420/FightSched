"use server";

import { refresh, updateTag } from "next/cache";
import { SNAPSHOT_TAG } from "@/lib/data/source";
import { errorText, requireFederation, requireSession } from "@/lib/admin/session";
import { supabaseServer } from "@/lib/supabase/server";

export type LiveResult = { error?: string; ok?: string };

/** Every live step: one RPC (one transaction), then the public snapshot is fresh again. */
async function step(fn: string, args: Record<string, unknown>, ok: string): Promise<LiveResult> {
  await requireSession();
  const sb = await supabaseServer();
  const { error } = await sb.rpc(fn, args);
  if (error) return { error: errorText(error) };
  updateTag(SNAPSHOT_TAG);
  refresh();
  return { ok };
}

export async function startBout(boutId: string) {
  return step("start_bout", { p_bout: boutId }, "Cīņa sākta.");
}
export async function startRound(boutId: string) {
  return step("start_round", { p_bout: boutId }, "Raunds sākts.");
}
export async function endRound(boutId: string) {
  return step("end_round", { p_bout: boutId }, "Raunds beidzies.");
}
export async function reopenBout(boutId: string) {
  return step("reopen_bout", { p_bout: boutId }, "Rezultāts atcelts: cīņa atkal notiek.");
}
export async function finishEvent(eventId: string) {
  return step("finish_event", { p_event: eventId }, "Pasākums pabeigts.");
}
export async function finishByDecision(boutId: string) {
  return step("finish_by_decision", { p_bout: boutId }, "Lēmums apstiprināts.");
}

export async function finishBout(
  boutId: string,
  r: {
    winner: "red" | "blue" | "nc";
    method: "KO" | "SUB" | "DQ" | null;
    round: number;
    time: string;
    detail: string;
  },
): Promise<LiveResult> {
  if (!/^\d{1,2}:[0-5]\d$/.test(r.time)) return { error: "Laiku ievadiet kā m:ss, piemēram 2:31." };
  return step(
    "finish_bout",
    {
      p_bout: boutId,
      p_winner: r.winner,
      p_method: r.winner === "nc" ? null : r.method,
      p_round: r.round,
      p_time: r.time,
      p_detail: r.detail,
    },
    "Rezultāts saglabāts.",
  );
}

export type Card = { official_id: string; red: number; blue: number };

/**
 * One round's cards. Called again by the offline queue: the database replaces a round sent
 * twice, so a retry never makes duplicates.
 */
export async function submitRound(
  boutId: string,
  round: number,
  cards: Card[],
): Promise<LiveResult> {
  return step(
    "submit_round_cards",
    { p_bout: boutId, p_round: round, p_cards: cards },
    `${round}. raunds saglabāts.`,
  );
}

/** What the cards give, before the moderator confirms it. */
export async function decisionPreview(
  boutId: string,
): Promise<{ winner?: string; detail?: string; complete?: boolean; error?: string }> {
  await requireSession();
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc("decision_of", { p_bout: boutId });
  if (error) return { error: errorText(error) };
  const d = (data as { winner: string; detail: string; complete: boolean }[] | null)?.[0];
  return d ?? { error: "Nav kartīšu." };
}

/* ---------- moderators of an event (its federation) ---------- */

export async function inviteModerator(eventId: string, email: string): Promise<LiveResult> {
  await requireFederation();
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc("invite_moderator", { p_event: eventId, p_email: email });
  if (error) return { error: errorText(error) };
  refresh();
  return {
    ok:
      data === "added"
        ? `${email} tagad ir šī pasākuma moderators.`
        : `Ielūgums ${email} izveidots. Palūdziet reģistrēties lapā /registreties ar šo e-pastu (atzīmējot „Mani ielūdza”); pēc e-pasta apstiprināšanas viņš būs moderators.`,
  };
}

export async function removeModerator(eventId: string, userId: string): Promise<LiveResult> {
  await requireFederation();
  const sb = await supabaseServer();
  const { error } = await sb.rpc("remove_moderator", { p_event: eventId, p_user: userId });
  if (error) return { error: errorText(error) };
  refresh();
  return { ok: "Moderators noņemts." };
}
