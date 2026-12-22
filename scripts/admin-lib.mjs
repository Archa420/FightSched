// Shared by make-admin.mjs and demo-users.mjs: a Supabase client with the secret key, for local
// scripts only. Reads .env.local. Never import this from the app.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

function loadEnv() {
  try {
    for (const line of readFileSync(new URL("../.env.local", import.meta.url), "utf8").split(
      "\n",
    )) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  } catch {
    // No .env.local: use the environment as it is.
  }
}

export function admin() {
  loadEnv();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    console.error("Vajag NEXT_PUBLIC_SUPABASE_URL un SUPABASE_SECRET_KEY (.env.local).");
    process.exit(1);
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

const LOCAL_DEFAULT = "demo-parole";

/** Is the Supabase URL this machine (a local `supabase start`)? */
export function isLocal() {
  loadEnv();
  try {
    const host = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
    return host === "127.0.0.1" || host === "localhost";
  } catch {
    return false;
  }
}

/**
 * The demo accounts' password: DEMO_PASSWORD, or "demo-parole" for a local database only. The
 * repository is public, so a cloud project must never use the default.
 */
export function demoPassword() {
  loadEnv();
  const p = process.env.DEMO_PASSWORD?.trim();
  if (p) {
    if (p.length < 12) {
      console.error("DEMO_PASSWORD jābūt vismaz 12 zīmes garai.");
      process.exit(1);
    }
    return { password: p, isDefault: false };
  }
  if (!isLocal()) {
    console.error(
      "Mākoņa projektam iestatiet DEMO_PASSWORD failā .env.local (vismaz 12 zīmes): noklusējuma parole ir redzama publiskajā repozitorijā.",
    );
    process.exit(1);
  }
  return { password: LOCAL_DEFAULT, isDefault: true };
}

/** The user with this email, created (confirmed) when missing; an existing one gets the password. */
export async function ensureUser(sb, email, password, meta = {}) {
  const made = await sb.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: meta,
  });
  if (!made.error) return made.data.user;
  for (let page = 1; page < 50; page++) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const u = data.users.find((x) => x.email?.toLowerCase() === email.toLowerCase());
    if (u) {
      const { error: upd } = await sb.auth.admin.updateUserById(u.id, { password });
      if (upd) throw upd;
      return u;
    }
    if (data.users.length < 200) break;
  }
  throw made.error;
}

export async function ensureMembership(sb, row) {
  const { error } = await sb.from("memberships").upsert(
    { ...row, decided_at: row.status === "approved" ? new Date().toISOString() : null },
    {
      onConflict: "user_id,role,organization_id,club_id",
    },
  );
  if (error) throw error;
}

export function check(res, what) {
  if (res.error) {
    console.error(`${what}: ${res.error.message}`);
    process.exit(1);
  }
  return res.data;
}
