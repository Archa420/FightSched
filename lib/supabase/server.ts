import "server-only";
import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";

/**
 * A Supabase client that acts as the signed-in user (their cookies), so row level security
 * decides what they see. Only for the panel, the auth pages and Server Actions: reading cookies
 * makes a route dynamic, so the public site never calls this.
 */
export async function supabaseServer() {
  const store = await cookies();
  // The client reads the clock (token expiry): keep that out of any prerender.
  await io();
  return createServerClient(
    env("NEXT_PUBLIC_SUPABASE_URL"),
    env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
    {
      cookies: {
        getAll: () => store.getAll(),
        setAll: (list) => {
          try {
            for (const { name, value, options } of list) store.set(name, value, options);
          } catch {
            // Called from a Server Component, where cookies are read-only. proxy.ts refreshes them.
          }
        },
      },
    },
  );
}

export function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} nav iestatīts (.env.local)`);
  return v;
}
