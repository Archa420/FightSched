import "server-only";
import { cacheLife, cacheTag } from "next/cache";

export const FEDERATIONS_TAG = "federations";
export type Federation = { id: string; name: string };

/** Approved federations, for the coach sign-up form. Public data: read without cookies, cached. */
export async function listFederations(): Promise<Federation[]> {
  "use cache";
  cacheTag(FEDERATIONS_TAG);
  cacheLife("hours");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return [];
  try {
    const res = await fetch(
      `${url}/rest/v1/organizations?select=id,name&kind=eq.federation&status=eq.approved&order=name`,
      { headers: { apikey: key } },
    );
    if (!res.ok) return [];
    return (await res.json()) as Federation[];
  } catch {
    // Database unreachable (e.g. during a build): an empty list rather than a failed page.
    return [];
  }
}
