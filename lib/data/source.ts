import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { demo, type Demo } from "./index";
import { fromSnapshot, type DbSnapshot } from "./from-db";
import { getNow } from "./now";

/** Cache tag of the public snapshot. Admin writes and the database webhook invalidate it. */
export const SNAPSHOT_TAG = "snapshot";

/**
 * Where the public site reads from: DATA_SOURCE=db (Supabase) or file (docs/demo/demo-data.json,
 * the default until the database is set up). Call inside <Suspense>, like getNow().
 */
export async function getData(): Promise<Demo> {
  const now = await getNow();
  if (process.env.DATA_SOURCE !== "db") return demo(now);
  return demo(now, fromSnapshot(await publicSnapshot(), now));
}

/**
 * public_snapshot() as the public (anon) role: no cookies, so it is cached for everyone.
 * Fresh within a minute on its own; at once when SNAPSHOT_TAG is invalidated.
 */
async function publicSnapshot(): Promise<DbSnapshot> {
  "use cache";
  cacheTag(SNAPSHOT_TAG);
  cacheLife("minutes");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error(
      "DATA_SOURCE=db needs NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    );
  }
  const res = await fetch(`${url}/rest/v1/rpc/public_snapshot`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: "{}",
  });
  if (!res.ok) throw new Error(`public_snapshot: ${res.status} ${await res.text()}`);
  return (await res.json()) as DbSnapshot;
}
