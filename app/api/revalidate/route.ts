import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { SNAPSHOT_TAG } from "@/lib/data/source";

/**
 * Called by a Supabase database webhook when public data changes outside the app (results,
 * events, fighters…). Send the secret in the `x-revalidate-secret` header.
 */
export async function POST(request: Request) {
  const secret = process.env.REVALIDATE_SECRET;
  const given = request.headers.get("x-revalidate-secret") ?? "";
  if (!secret || !same(given, secret)) {
    return Response.json({ ok: false }, { status: 401 });
  }
  // The next visitor gets fresh data, not a stale copy: results must show at once.
  revalidateTag(SNAPSHOT_TAG, { expire: 0 });
  return Response.json({ ok: true });
}

function same(a: string, b: string): boolean {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
