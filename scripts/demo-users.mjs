// Demo accounts for trying the panel locally (after `supabase db reset`, which loads the demo
// data). Not part of seed.sql: the demo-purge test expects no accounts tied to demo rows.
//   pnpm db:demo-users
// Password: DEMO_PASSWORD from .env.local; "demo-parole" only for a local database.
import { admin, check, demoPassword, ensureMembership, ensureUser } from "./admin-lib.mjs";

const { password: PASSWORD, isDefault } = demoPassword();
const sb = admin();

const fed = check(
  await sb
    .from("organizations")
    .select("id, name")
    .eq("slug", "latgales-kikboksa-federacija")
    .single(),
  "Demo federācija (pnpm exec supabase db reset ielādē demo datus)",
);

const superAdmin = await ensureUser(sb, "admin@demo.lv", PASSWORD, { full_name: "Super Admins" });
await ensureMembership(sb, {
  user_id: superAdmin.id,
  role: "admin",
  organization_id: null,
  club_id: null,
  status: "approved",
});

const fedAdmin = await ensureUser(sb, "federacija@demo.lv", PASSWORD, {
  full_name: "Federācijas Admine",
});
await ensureMembership(sb, {
  user_id: fedAdmin.id,
  role: "organizer",
  organization_id: fed.id,
  club_id: null,
  status: "approved",
});

// The sign-up trigger makes these coaches pending; one is approved here, one waits.
const coach = await ensureUser(sb, "treneris@demo.lv", PASSWORD, {
  full_name: "Andris Treneris",
  role: "coach",
  organization_id: fed.id,
});
await ensureMembership(sb, {
  user_id: coach.id,
  role: "coach",
  organization_id: fed.id,
  club_id: null,
  status: "approved",
});
await ensureUser(sb, "jauns@demo.lv", PASSWORD, {
  full_name: "Jauns Treneris",
  role: "coach",
  organization_id: fed.id,
});

// One fighter for the approved coach, ready to register for the kickboxing events.
const club = check(
  await sb.from("clubs").select("id").eq("slug", "daugavpils-kikbokss").maybeSingle(),
  "Klubs",
);
const anyClub = club ?? check(await sb.from("clubs").select("id").limit(1).single(), "Klubs");
const exists = check(
  await sb
    .from("fighters")
    .select("id")
    .eq("coach_user_id", coach.id)
    .eq("last_name", "Kalniņš")
    .maybeSingle(),
  "Cīkstonis",
);
if (!exists) {
  const f = check(
    await sb
      .from("fighters")
      .insert({
        first_name: "Roberts",
        last_name: "Kalniņš",
        full_name: "Roberts Kalniņš",
        birth_date: "2008-05-14",
        gender: "M",
        country: "LV",
        club_id: anyClub.id,
        sport: "kik",
        level: "amateur",
        weight_kg: 66.4,
        coach_user_id: coach.id,
        coach_name: "Andris Treneris",
        status: "pending",
        is_demo: true,
      })
      .select("id")
      .single(),
    "Cīkstonis",
  );
  const classes = check(
    await sb.from("weight_classes").select("id").eq("sport", "kik").in("name", ["67 kg", "71 kg"]),
    "Kategorijas",
  );
  check(
    await sb
      .from("fighter_weight_classes")
      .insert(classes.map((c) => ({ fighter_id: f.id, weight_class_id: c.id }))),
    "Kategorijas",
  );
}

// A moderator for one of the federation's fight nights (the next one still to run).
const modEvent = check(
  await sb
    .from("events")
    .select("id, name, starts_at")
    .eq("organization_id", fed.id)
    .eq("type", "fight_night")
    .in("status", ["published", "live"])
    .order("starts_at")
    .limit(1)
    .maybeSingle(),
  "Moderatora pasākums",
);
if (modEvent) {
  const mod = await ensureUser(sb, "moderators@demo.lv", PASSWORD, {
    full_name: "Marta Moderatore",
  });
  await ensureMembership(sb, {
    user_id: mod.id,
    role: "moderator",
    organization_id: fed.id,
    club_id: null,
    status: "approved",
  });
  check(
    await sb
      .from("event_staff")
      .upsert({ event_id: modEvent.id, user_id: mod.id }, { onConflict: "event_id,user_id" }),
    "Moderatora pasākums",
  );
}

console.log(`Demo konti (parole: ${isDefault ? PASSWORD : "DEMO_PASSWORD no .env.local"}):
  admin@demo.lv        super-admins: federācijas un ielūgumi
  federacija@demo.lv   ${fed.name}: pieteikumi un sacensības
  treneris@demo.lv     apstiprināts treneris ar cīkstoni Roberts Kalniņš
  jauns@demo.lv        treneris, kas gaida federācijas apstiprinājumu
  moderators@demo.lv   ${modEvent ? `moderators pasākumā „${modEvent.name}”` : "(nav publicēta federācijas cīņu vakara)"}`);
