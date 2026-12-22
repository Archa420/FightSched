import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

/** Sign out (a form POST from the panel), then back to the login page. */
export async function POST(request: NextRequest) {
  const sb = await supabaseServer();
  await sb.auth.signOut();
  return NextResponse.redirect(new URL("/pieslegties?zina=izrakstijies", request.url), 303);
}
