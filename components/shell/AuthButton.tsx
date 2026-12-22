"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

/**
 * "Pieslēgties", or "Panelis" when signed in. Read in the browser, so the public pages stay
 * static: the server never looks at cookies for them.
 */
export function AuthButton() {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    const sb = supabaseBrowser();
    if (!sb) return;
    let live = true;
    sb.auth.getSession().then(({ data }) => live && setSignedIn(!!data.session));
    const { data: sub } = sb.auth.onAuthStateChange((_e, session) => setSignedIn(!!session));
    return () => {
      live = false;
      sub.subscription.unsubscribe();
    };
  }, []);
  return (
    <Link
      className="auth-link"
      href={signedIn ? "/admin" : "/pieslegties"}
      title="Treneriem un federācijām"
      prefetch={false}
    >
      {signedIn ? "Panelis" : "Pieslēgties"}
    </Link>
  );
}
