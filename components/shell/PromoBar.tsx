"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";

export const PROMO_KEY = "cinu-promo";

/**
 * Fixed bar for the next main event (the same event as the home hero). × hides it for the session.
 * It is not shown on that event's own pages. While it shows, the page reserves its height
 * (see .has-promo in shell.css), so no content sits behind it.
 */
export function PromoBar({
  id,
  name,
  date,
  matchup,
}: {
  id: string;
  name: string;
  date: string;
  matchup: [string, string] | null;
}) {
  const path = usePathname() ?? "/";
  const [closed, setClosed] = useState(true);
  useEffect(() => {
    let x = false;
    try {
      x = sessionStorage.getItem(PROMO_KEY) === id;
    } catch {}
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setClosed(x);
  }, [id]);

  const own = path === `/sacensibas/${id}` || path.startsWith(`/sacensibas/${id}/`);
  const show = !closed && !own;
  useEffect(() => {
    document.documentElement.classList.toggle("has-promo", show);
    return () => document.documentElement.classList.remove("has-promo");
  }, [show]);
  if (!show) return null;

  const close = () => {
    try {
      sessionStorage.setItem(PROMO_KEY, id);
    } catch {}
    setClosed(true);
  };
  return (
    <aside className="promo" aria-label="Nākamās sacensības">
      <div className="promo-in">
        <p className="promo-txt">
          <b className="promo-ev">{name}</b>
          <span className="promo-date">{date}</span>
          {matchup ? (
            <span className="promo-m">
              {matchup[0]} <span className="vs">vs</span> {matchup[1]}
            </span>
          ) : null}
        </p>
        <Link className="btn btn-outline promo-btn" href={`/sacensibas/${id}`}>
          Cīņu kartīte
        </Link>
        <button type="button" className="promo-x" aria-label="Aizvērt" onClick={close}>
          <Icon name="x" />
        </button>
      </div>
    </aside>
  );
}
