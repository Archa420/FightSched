"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { SNAPSHOT_TAG } from "@/lib/data/source";
import { keep, type FormState } from "@/lib/admin/form";
import { errorText, requireFederation } from "@/lib/admin/session";
import { rigaToDate } from "@/lib/domain/lv";
import { supabaseServer } from "@/lib/supabase/server";

const FIELDS = [
  "id",
  "organization_id",
  "name",
  "sport",
  "type",
  "date",
  "time",
  "venue",
  "city",
  "age_group_id",
  "age_min",
  "age_max",
  "status",
  "tickets",
];
const STATUSES = ["draft", "published", "live", "finished", "cancelled"];
const like = (s: string) => s.replace(/[%_*]/g, "\\$&");

export async function saveEvent(_: FormState, fd: FormData): Promise<FormState> {
  const s = await requireFederation();
  const fields = keep(fd, ...FIELDS);
  const classes = fd.getAll("classes").map(String).filter(Boolean);
  fields.classes = classes.join(",");
  const fail = (error: string): FormState => ({ error, fields });
  const f = fields;

  const org = f.organization_id || s.fedIds[0];
  if (!org || (!s.isAdmin && !s.fedIds.includes(org))) return fail("Izvēlieties federāciju.");
  if (!f.name) return fail("Ievadiet nosaukumu.");
  if (!["mma", "boks", "kik"].includes(f.sport)) return fail("Izvēlieties sporta veidu.");
  if (f.type !== "fight_night" && f.type !== "tournament") return fail("Izvēlieties veidu.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date) || !/^\d{2}:\d{2}$/.test(f.time))
    return fail("Ievadiet datumu un laiku.");
  if (!STATUSES.includes(f.status)) return fail("Izvēlieties statusu.");
  if (!f.venue || !f.city) return fail("Ievadiet vietu un pilsētu.");
  const ageMin = f.age_min ? Number(f.age_min) : null;
  const ageMax = f.age_max ? Number(f.age_max) : null;
  if (
    (ageMin !== null && !(ageMin >= 4 && ageMin <= 99)) ||
    (ageMax !== null && !(ageMax >= 4 && ageMax <= 99))
  )
    return fail("Vecumam jābūt no 4 līdz 99.");
  if (ageMin !== null && ageMax !== null && ageMin > ageMax)
    return fail("Vecums „no” ir lielāks par „līdz”.");

  const sb = await supabaseServer();

  // Venue: an existing one by name and city, or a new one.
  const { data: v } = await sb
    .from("venues")
    .select("id")
    .ilike("name", like(f.venue))
    .ilike("city", like(f.city))
    .limit(1);
  let venueId = v?.[0]?.id as string | undefined;
  if (!venueId) {
    const made = await sb
      .from("venues")
      .insert({ name: f.venue, city: f.city, organization_id: org })
      .select("id")
      .single();
    if (made.error) return fail(errorText(made.error));
    venueId = made.data.id;
  }

  // Age group: picked from the list, or made from "no–līdz".
  let ageGroupId: string | null = f.age_group_id || null;
  if (!ageGroupId && (ageMin !== null || ageMax !== null)) {
    const code = `${ageMin ?? ""}-${ageMax ?? ""}`;
    const name =
      ageMin !== null && ageMax !== null
        ? `${ageMin}–${ageMax} gadi`
        : ageMin !== null
          ? `No ${ageMin} gadiem`
          : `Līdz ${ageMax} gadiem`;
    const { data: ag } = await sb
      .from("age_groups")
      .select("id")
      .eq("organization_id", org)
      .eq("sport", f.sport)
      .eq("code", code)
      .limit(1);
    ageGroupId = ag?.[0]?.id ?? null;
    if (!ageGroupId) {
      const made = await sb
        .from("age_groups")
        .insert({
          organization_id: org,
          sport: f.sport,
          code,
          name,
          min_age: ageMin,
          max_age: ageMax,
        })
        .select("id")
        .single();
      if (made.error) return fail(errorText(made.error));
      ageGroupId = made.data.id;
    }
  }

  const row = {
    organization_id: org,
    name: f.name,
    sport: f.sport,
    type: f.type,
    starts_at: rigaToDate(f.date, f.time).toISOString(),
    venue_id: venueId,
    age_group_id: ageGroupId,
    status: f.status,
    tickets_text: f.tickets || null,
    ...(f.status === "published" ? { published_at: new Date().toISOString() } : {}),
  };
  const saved = f.id
    ? await sb.from("events").update(row).eq("id", f.id).select("id").single()
    : await sb.from("events").insert(row).select("id").single();
  if (saved.error || !saved.data) return fail(errorText(saved.error));
  const eventId = saved.data.id as string;

  // Allowed weight classes: none ticked means all are allowed.
  let q = sb.from("event_weight_classes").delete().eq("event_id", eventId);
  if (classes.length) q = q.not("weight_class_id", "in", `(${classes.join(",")})`);
  const del = await q;
  if (del.error) return fail(errorText(del.error));
  if (classes.length) {
    const add = await sb.from("event_weight_classes").upsert(
      classes.map((weight_class_id) => ({ event_id: eventId, weight_class_id })),
      { onConflict: "event_id,weight_class_id", ignoreDuplicates: true },
    );
    if (add.error) return fail(errorText(add.error));
  }

  updateTag(SNAPSHOT_TAG);
  redirect(`/admin/sacensibas/${eventId}?zina=saglabats`);
}
