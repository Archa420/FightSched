"use client";

import { useEffect, useState } from "react";
import { countdown, plural } from "@/lib/domain/lv";

const UNITS = [
  ["days", "diena", "dienas"],
  ["hours", "stunda", "stundas"],
  ["minutes", "minūte", "minūtes"],
  ["seconds", "sekunde", "sekundes"],
] as const;

/**
 * "Līdz sākumam" + days, hours, minutes, seconds, ticking every second (the prototype's
 * countInner + setInterval). First paint uses the server's `now`, so hydration matches.
 * Fixed-width cells with tabular figures: the tick never moves anything.
 */
export function Countdown({
  at,
  now,
  className = "",
}: {
  at: number;
  now: number;
  className?: string;
}) {
  const [t, setT] = useState(now);
  useEffect(() => {
    // Browser clock from here on; it is what the prototype ticked with.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setT(Date.now());
    const id = setInterval(() => setT(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const c = countdown(new Date(at), new Date(t));
  return (
    <div className={`count dark ${className}`} role="timer" aria-label="Līdz sākumam">
      <span className="count-l label">Līdz sākumam</span>
      <span className="cus">
        {UNITS.map(([k, one, many]) => (
          <span className="cu" key={k}>
            <b className="num">{String(c[k]).padStart(2, "0")}</b>
            <small>{plural(c[k], one, many)}</small>
          </span>
        ))}
      </span>
    </div>
  );
}
