"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useFilters } from "@/lib/client/filters";
import type { Sport } from "@/lib/demo/types";

/** The whole sport card is one link to Sacensības, which opens already filtered to the sport. */
export function SportLink({
  sport,
  className,
  children,
}: {
  sport: Sport;
  className: string;
  children: ReactNode;
}) {
  const [, set] = useFilters();
  return (
    <Link
      className={className}
      href="/sacensibas"
      onClick={() => {
        set("sport", sport);
        set("when", "upcoming");
      }}
    >
      {children}
    </Link>
  );
}
