/**
 * The public live state of one event: a version and each bout's state. Not cached. Public
 * pages read it after a Realtime signal (or every 15 s while a bout is live) and refresh when the
 * version changed. Only public events; no birth dates, no staff.
 */
export async function GET(_req: Request, ctx: RouteContext<"/api/live/[slug]">) {
  const { slug } = await ctx.params;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const headers = { "Cache-Control": "no-store" };
  if (process.env.DATA_SOURCE !== "db" || !url || !key || !/^[a-z0-9-]{1,80}$/.test(slug))
    return Response.json(null, { status: 404, headers });
  try {
    const res = await fetch(`${url}/rest/v1/rpc/live_state`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ p_slug: slug }),
      cache: "no-store",
    });
    if (!res.ok) return Response.json(null, { status: 502, headers });
    const state = await res.json();
    return Response.json(state, { status: state ? 200 : 404, headers });
  } catch {
    return Response.json(null, { status: 502, headers });
  }
}
