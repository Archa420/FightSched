import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/admin/form";
import { supabaseServer } from "@/lib/supabase/server";

/** Links from Supabase emails: sign-up confirmation, password reset (token_hash), or PKCE code. */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const next = safeNext(url.searchParams.get("next"));
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const code = url.searchParams.get("code");
  const sb = await supabaseServer();

  const { error } =
    tokenHash && type
      ? await sb.auth.verifyOtp({ type, token_hash: tokenHash })
      : code
        ? await sb.auth.exchangeCodeForSession(code)
        : { error: new Error("no token") };

  return NextResponse.redirect(new URL(error ? "/pieslegties?zina=saite" : next, url));
}
