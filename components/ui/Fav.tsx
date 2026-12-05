"use client";

import { useFavorites, type FavKind } from "@/lib/client/favorites";
import { Icon } from "./Icon";
import type { Variant } from "./Button";

/** "Saglabāt" / "Saglabāts" button (the prototype's favPill). */
export function SaveButton({
  k,
  id,
  variant = "gold",
  className = "",
}: {
  k: FavKind;
  id: string;
  variant?: Variant;
  className?: string;
}) {
  const { isFav, toggle } = useFavorites();
  const on = isFav(k, id);
  return (
    <button
      type="button"
      className={`btn btn-${variant} fav ${className}`}
      aria-pressed={on}
      onClick={() => toggle(k, id)}
    >
      <Icon name="star" />
      {on ? "Saglabāts" : "Saglabāt"}
    </button>
  );
}

/** Square star toggle (the prototype's favBtn). */
export function FavStar({ k, id, label }: { k: FavKind; id: string; label: string }) {
  const { isFav, toggle } = useFavorites();
  const on = isFav(k, id);
  return (
    <button
      type="button"
      className="star"
      aria-pressed={on}
      aria-label={`${on ? "Noņemt no favorītiem" : "Pievienot favorītiem"}: ${label}`}
      onClick={() => toggle(k, id)}
    >
      <Icon name="star" />
    </button>
  );
}
