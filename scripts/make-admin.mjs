// Makes an existing account the super-admin (creates federations and invites their admins).
//   pnpm db:make-admin you@example.com
// Uses SUPABASE_SECRET_KEY from .env.local: run it on your machine only.
import { admin, ensureMembership } from "./admin-lib.mjs";

const email = process.argv[2];
if (!email) {
  console.error("Lietojums: pnpm db:make-admin e-pasts@piemers.lv");
  process.exit(1);
}
const sb = admin();
let user;
for (let page = 1; page < 50 && !user; page++) {
  const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 });
  if (error) throw error;
  user = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (data.users.length < 200) break;
}
if (!user) {
  console.error(`Konts ${email} nav atrasts: vispirms reģistrējieties lapā /registreties.`);
  process.exit(1);
}
await ensureMembership(sb, {
  user_id: user.id,
  role: "admin",
  organization_id: null,
  club_id: null,
  status: "approved",
});
console.log(`${email} tagad ir super-admins.`);
