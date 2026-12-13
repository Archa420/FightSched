"use server";

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { SNAPSHOT_TAG } from "@/lib/data/source";
import { keep, text, type FormState } from "@/lib/admin/form";
import { errorText, requireCoach } from "@/lib/admin/session";
import { supabaseServer } from "@/lib/supabase/server";

const SPORTS = ["mma", "boks", "kik"];
const COUNTRIES = ["LV", "LT", "EE", "PL"];
const FIELDS = [
  "id",
  "first_name",
  "last_name",
  "club",
  "country",
  "birth_date",
  "gender",
  "sport",
  "level",
  "weight_kg",
];

export async function saveFighter(_: FormState, fd: FormData): Promise<FormState> {
  const s = await requireCoach();
  const fields = keep(fd, ...FIELDS);
  const classes = fd.getAll("classes").map(String).filter(Boolean);
  fields.classes = classes.join(",");
  const fail = (error: string): FormState => ({ error, fields });

  const { id, first_name, last_name, club, country, birth_date, gender, sport, level } = fields;
  if (!first_name || !last_name) return fail("Ievadiet vārdu un uzvārdu.");
  if (!club) return fail("Norādiet klubu.");
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(birth_date) ||
    birth_date < "1900-01-02" ||
    new Date(birth_date) > new Date()
  )
    return fail("Ievadiet derīgu dzimšanas datumu.");
  if (gender !== "M" && gender !== "S") return fail("Izvēlieties dzimumu.");
  if (!SPORTS.includes(sport)) return fail("Izvēlieties sporta veidu.");
  if (level !== "amateur" && level !== "pro") return fail("Izvēlieties līmeni.");
  if (!COUNTRIES.includes(country)) return fail("Izvēlieties valsti.");
  const weight = fields.weight_kg ? Number(fields.weight_kg.replace(",", ".")) : null;
  if (weight !== null && !(weight >= 20 && weight <= 250))
    return fail("Svaram jābūt no 20 līdz 250 kg.");
  if (classes.length === 0) return fail("Atzīmējiet vismaz vienu svara kategoriju.");

  const sb = await supabaseServer();

  // The club: an existing one by name, or a new one in the coach's federation (it then waits
  // for the federation's approval).
  const { data: found } = await sb
    .from("clubs")
    .select("id, name")
    .ilike("name", club.replace(/[%_]/g, "\\$&"));
  let clubId = (found ?? [])[0]?.id as string | undefined;
  if (!clubId) {
    const fed = s.memberships.find(
      (m) => m.role === "coach" && m.status === "approved",
    )?.organization_id;
    const { data: made, error } = await sb
      .from("clubs")
      .insert({ name: club, organization_id: fed })
      .select("id")
      .single();
    if (error || !made) return fail(errorText(error));
    clubId = made.id;
  }

  const row = {
    first_name,
    last_name,
    full_name: `${first_name} ${last_name}`,
    club_id: clubId,
    country,
    birth_date,
    gender,
    sport,
    level,
    weight_kg: weight,
  };
  const saved = id
    ? await sb
        .from("fighters")
        .update(row)
        .eq("id", id)
        .eq("coach_user_id", s.userId)
        .select("id, status")
        .single()
    : await sb.from("fighters").insert(row).select("id, status").single();
  if (saved.error || !saved.data) {
    return fail(
      saved.error?.code === "23505"
        ? "Šāds cīkstonis (vārds, dzimšanas datums, klubs) jau ir reģistrēts."
        : errorText(saved.error),
    );
  }
  const fighterId = saved.data.id as string;

  // Weight classes: remove the unticked, add the new.
  const del = await sb
    .from("fighter_weight_classes")
    .delete()
    .eq("fighter_id", fighterId)
    .not("weight_class_id", "in", `(${classes.join(",")})`);
  if (del.error) return fail(errorText(del.error));
  const add = await sb.from("fighter_weight_classes").upsert(
    classes.map((weight_class_id) => ({ fighter_id: fighterId, weight_class_id })),
    { onConflict: "fighter_id,weight_class_id", ignoreDuplicates: true },
  );
  if (add.error) return fail(errorText(add.error));

  if (saved.data.status === "approved") updateTag(SNAPSHOT_TAG);
  redirect("/admin/cikstoni");
}

export async function deleteFighter(_: FormState, fd: FormData): Promise<FormState> {
  const s = await requireCoach();
  const sb = await supabaseServer();
  const { data, error } = await sb
    .from("fighters")
    .delete()
    .eq("id", text(fd, "id"))
    .eq("coach_user_id", s.userId)
    .select("status");
  if (error) {
    return {
      error:
        error.code === "23503"
          ? "Cīkstonis jau ir ielikts cīņā, tāpēc to dzēst nevar."
          : errorText(error),
    };
  }
  if (data?.[0]?.status === "approved") updateTag(SNAPSHOT_TAG);
  redirect("/admin/cikstoni");
}
