"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

type State = { version: string; live: boolean } | null;
const POLL_MS = 15_000;

/**
 * Keeps a public page fresh while its events run, without a reload and without changing how it
 * looks. It listens on the private Realtime topics event:<slug> (listen only: nobody can send
 * there with the public key). A signal carries no scores: the page reads /api/live/<slug> and
 * refreshes when the version changed. Without Realtime it checks every 15 seconds while live.
 */
export function LiveRefresh({ slugs, live }: { slugs: string[]; live: boolean }) {
  const router = useRouter();
  const key = slugs.join(",");

  useEffect(() => {
    const list = key ? key.split(",") : [];
    if (!list.length) return;
    const seen = new Map<string, string>();
    let anyLive = live;
    let stopped = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const check = async (slug: string): Promise<boolean> => {
      try {
        const res = await fetch(`/api/live/${slug}`, { cache: "no-store" });
        if (!res.ok) return false;
        const s = (await res.json()) as State;
        if (!s) return false;
        anyLive = anyLive || s.live;
        const before = seen.get(slug);
        seen.set(slug, s.version);
        return before !== undefined && before !== s.version;
      } catch {
        return false;
      }
    };
    const checkAll = async () => {
      const changed = (await Promise.all(list.map(check))).some(Boolean);
      if (changed && !stopped) router.refresh();
    };
    // A signal can arrive a moment before the cached page data is renewed: refresh, then once more.
    const onSignal = () => {
      timers.push(setTimeout(() => void checkAll(), 300));
      timers.push(setTimeout(() => !stopped && router.refresh(), 1800));
    };

    void checkAll();
    const poll = setInterval(() => {
      if (anyLive && document.visibilityState === "visible") void checkAll();
    }, POLL_MS);

    const sb = supabaseBrowser();
    const channels: { unsubscribe: () => unknown }[] = [];
    if (sb) {
      void sb.realtime.setAuth().then(() => {
        if (stopped) return;
        for (const slug of list) {
          const ch = sb
            .channel(`event:${slug}`, { config: { private: true } })
            .on("broadcast", { event: "changed" }, onSignal)
            .subscribe();
          channels.push(ch);
        }
      });
    }
    return () => {
      stopped = true;
      clearInterval(poll);
      for (const t of timers) clearTimeout(t);
      for (const ch of channels) void ch.unsubscribe();
    };
  }, [key, live, router]);

  return null;
}
