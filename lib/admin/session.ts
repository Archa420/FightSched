import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { supabaseServer } from "@/lib/supabase/server";

export type Role = "admin" | "organizer" | "coach" | "moderator";
export type Approval = "pending" | "approved" | "rejected";

export type Membership = {
  id: string;
  role: Role;
  status: Approval;
  reason: string | null;
  organization_id: string | null;
  org: { name: string; kind: "federation" | "promoter" } | null;
};

export type Session = {
  userId: string;
  email: string;
  name: string;
  memberships: Membership[];
  isAdmin: boolean;
  /** Federations (organizations) where the user is an approved admin (organizer). */
  fedIds: string[];
  /** Approved coach in at least one federation. */
  isCoach: boolean;
  /** Events the user moderates (event_staff, with an approved moderator role). */
  modEventIds: string[];
};

/** Is Supabase configured? Without it the panel shows a setup note instead of failing. */
export const supabaseConfigured = () =>
  !!process.env.NEXT_PUBLIC_SUPABASE_URL && !!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/**
 * The signed-in user and their roles, once per request. Null when signed out.
 * Row level security is the real guard; this only decides what the panel shows.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  if (!supabaseConfigured()) return null;
  const sb = await supabaseServer();
  const { data } = await sb.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;

  // Invites sent after the account was made become roles on the next visit.
  await sb.rpc("claim_invites");

  const [{ data: rows }, { data: profile }, { data: staff }] = await Promise.all([
    sb
      .from("memberships")
      .select("id, role, status, reason, organization_id, org:organizations(name, kind)")
      .eq("user_id", claims.sub)
      .order("created_at"),
    sb.from("profiles").select("full_name").eq("id", claims.sub).maybeSingle(),
    sb
      .from("event_staff")
      .select("event_id, event:events(organization_id)")
      .eq("user_id", claims.sub),
  ]);
  const memberships = (rows ?? []) as unknown as Membership[];
  const approved = memberships.filter((m) => m.status === "approved");
  return {
    userId: claims.sub,
    email: String(claims.email ?? ""),
    name: profile?.full_name || String(claims.email ?? ""),
    memberships,
    isAdmin: approved.some((m) => m.role === "admin"),
    fedIds: approved.filter((m) => m.role === "organizer").map((m) => m.organization_id!),
    isCoach: approved.some((m) => m.role === "coach"),
    modEventIds: (
      (staff ?? []) as unknown as { event_id: string; event: { organization_id: string } | null }[]
    )
      .filter((x) =>
        approved.some(
          (m) => m.role === "moderator" && m.organization_id === x.event?.organization_id,
        ),
      )
      .map((x) => x.event_id),
  };
});

/** Signed in, with at least one approved role; otherwise to the login or the waiting page. */
export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/pieslegties");
  if (!s.isAdmin && !s.isCoach && s.fedIds.length === 0 && s.modEventIds.length === 0)
    redirect("/admin/gaida");
  return s;
}

/** Only a moderator: no other panel than the live one. */
export const onlyModerator = (s: Session) =>
  !s.isAdmin && !s.isCoach && s.fedIds.length === 0 && s.modEventIds.length > 0;

/**
 * May run this event live: the admin, its federation, or a moderator on its staff. The database
 * checks the same (can_moderate_event) on every step.
 */
export async function requireModerator(eventId: string): Promise<Session> {
  const s = await requireSession();
  if (s.isAdmin || s.modEventIds.includes(eventId)) return s;
  if (s.fedIds.length > 0) {
    const sb = await supabaseServer();
    const { data } = await sb
      .from("events")
      .select("organization_id")
      .eq("id", eventId)
      .maybeSingle();
    if (data && s.fedIds.includes(data.organization_id as string)) return s;
  }
  redirect(onlyModerator(s) ? "/admin/tiesraide" : "/admin");
}

export async function requireCoach(): Promise<Session> {
  const s = await requireSession();
  if (!s.isCoach) redirect("/admin");
  return s;
}

/** A federation admin, or the admin (who may act for any federation). */
export async function requireFederation(): Promise<Session> {
  const s = await requireSession();
  if (!s.isAdmin && s.fedIds.length === 0) redirect("/admin");
  return s;
}

export async function requireAdmin(): Promise<Session> {
  const s = await requireSession();
  if (!s.isAdmin) redirect("/admin");
  return s;
}

/** Latvian text for a Postgres or Supabase error, for the forms. */
export function errorText(e: { code?: string; message?: string } | null | undefined): string {
  if (!e) return "";
  // Messages raised by our own functions are already Latvian.
  if (e.message && /[āčēģīķļņšūž]/i.test(e.message) && !/violates|permission/.test(e.message))
    return e.message;
  switch (e.code) {
    case "42501":
      return "Nav tiesību veikt šo darbību.";
    case "23505":
      return "Šāds ieraksts jau eksistē.";
    case "23503":
      return "Ierakstu nevar dzēst: tas jau tiek izmantots (piemēram, cīņā).";
    case "23514":
      return "Dati neatbilst noteikumiem.";
    case "22P02":
    case "22007":
      return "Nepareizs formāts.";
    default:
      return "Neizdevās saglabāt. Mēģiniet vēlreiz.";
  }
}
