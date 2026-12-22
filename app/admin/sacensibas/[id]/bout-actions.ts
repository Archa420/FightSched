"use server";

import { refresh, updateTag } from "next/cache";
import { SNAPSHOT_TAG } from "@/lib/data/source";
import { errorText, requireFederation } from "@/lib/admin/session";
import { supabaseServer } from "@/lib/supabase/server";

export type CornerInput =
  | { kind: "fighter"; fighter_id: string }
  | { kind: "guest"; name: string; country: string }
  | { kind: "open" };

export type BoutInput = {
  weight_class_id: string;
  weight_label: string;
  rounds: number;
  round_minutes: number;
  title: string;
  is_main_event: boolean;
  note: string;
  red: CornerInput;
  blue: CornerInput;
  /** Official ids by seat (1–3); "" for an empty seat. */
  judges: string[];
};

export type ActionResult = { error?: string; ok?: string; id?: string };

const corner = (c: CornerInput) =>
  c.kind === "fighter"
    ? { fighter_id: c.fighter_id }
    : c.kind === "guest"
      ? { entrant_name: c.name.trim(), entrant_country: c.country }
      : {};

function changed() {
  updateTag(SNAPSHOT_TAG);
  refresh();
}

export async function saveBout(
  eventId: string,
  boutId: string | null,
  b: BoutInput,
): Promise<ActionResult> {
  await requireFederation();
  if (!Number.isInteger(b.rounds) || b.rounds < 1 || b.rounds > 12)
    return { error: "Raundu skaitam jābūt no 1 līdz 12." };
  if (!(b.round_minutes > 0 && b.round_minutes <= 10))
    return { error: "Raunda garumam jābūt no 0,5 līdz 10 minūtēm." };
  for (const c of [b.red, b.blue])
    if (c.kind === "guest" && !c.name.trim()) return { error: "Ievadiet viesa vārdu." };
  if (
    b.red.kind === "fighter" &&
    b.blue.kind === "fighter" &&
    b.red.fighter_id === b.blue.fighter_id
  )
    return { error: "Viens cīkstonis nevar būt abos stūros." };
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc("save_bout", {
    p_event: eventId,
    p_bout: boutId,
    p_data: {
      weight_class_id: b.weight_class_id || null,
      weight_label: b.weight_label,
      rounds: b.rounds,
      round_minutes: b.round_minutes,
      title: b.title,
      is_main_event: b.is_main_event,
      note: b.note,
      red: corner(b.red),
      blue: corner(b.blue),
      judges: b.judges.filter(Boolean),
    },
  });
  if (error) return { error: errorText(error) };
  changed();
  return { ok: "Cīņa saglabāta.", id: data as string };
}

export async function checkCorner(
  eventId: string,
  boutId: string | null,
  fighterId: string,
  weightClassId: string,
): Promise<string[]> {
  await requireFederation();
  const sb = await supabaseServer();
  const { data } = await sb.rpc("bout_corner_check", {
    p_event: eventId,
    p_bout: boutId,
    p_fighter: fighterId,
    p_weight_class: weightClassId || null,
  });
  return (data as string[] | null) ?? [];
}

export async function reorderBouts(eventId: string, ids: string[]): Promise<ActionResult> {
  await requireFederation();
  const sb = await supabaseServer();
  const { error } = await sb.rpc("reorder_bouts", { p_event: eventId, p_ids: ids });
  if (error) return { error: errorText(error) };
  changed();
  return { ok: "Secība saglabāta." };
}

export async function deleteBout(boutId: string): Promise<ActionResult> {
  await requireFederation();
  const sb = await supabaseServer();
  const { error } = await sb.rpc("delete_bout", { p_bout: boutId });
  if (error) return { error: errorText(error) };
  changed();
  return { ok: "Cīņa dzēsta." };
}

export async function copyJudges(eventId: string, boutId: string): Promise<ActionResult> {
  await requireFederation();
  const sb = await supabaseServer();
  const { data, error } = await sb.rpc("copy_judges", { p_event: eventId, p_bout: boutId });
  if (error) return { error: errorText(error) };
  changed();
  return { ok: `Tiesneši nokopēti (${data as number} vietas).` };
}

/** A new judge for the event's federation; returns its id. */
export async function addOfficial(orgId: string, name: string): Promise<ActionResult> {
  await requireFederation();
  const full = name.trim();
  if (full.length < 3) return { error: "Ievadiet tiesneša vārdu un uzvārdu." };
  const sb = await supabaseServer();
  const { data, error } = await sb
    .from("officials")
    .insert({ full_name: full, organization_id: orgId })
    .select("id")
    .single();
  if (error || !data) return { error: errorText(error) };
  return { ok: "Tiesnesis pievienots.", id: data.id as string };
}
