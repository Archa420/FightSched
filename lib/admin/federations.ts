import "server-only";
import type { Session } from "./session";
import { supabaseServer } from "@/lib/supabase/server";

/** Federations the user can create events for: their own, or every federation for the admin. */
export async function myFederations(s: Session): Promise<{ id: string; name: string }[]> {
  const sb = await supabaseServer();
  let q = sb.from("organizations").select("id, name").order("name");
  q = s.isAdmin ? q.eq("kind", "federation") : q.in("id", s.fedIds);
  const { data } = await q;
  return (data ?? []) as { id: string; name: string }[];
}
