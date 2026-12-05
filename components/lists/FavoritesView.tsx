"use client";

import type { ReactNode } from "react";
import { useFavorites } from "@/lib/client/favorites";
import { FighterTable, type FighterRowData } from "@/components/fighters/FighterTable";

/** Favorīti (the prototype's viewFav): saved events and fighters, from localStorage cinu-fav. */
export function FavoritesView({
  events,
  fighters,
}: {
  events: [string, ReactNode][];
  fighters: FighterRowData[];
}) {
  const { isFav } = useFavorites();
  const es = events.filter(([id]) => isFav("e", id));
  const fs = fighters.filter((f) => isFav("f", f.id));
  return (
    <>
      <section className="sec" aria-labelledby="fav-e">
        <h2 className="sec-title" id="fav-e">
          Sacensības
        </h2>
        {es.length ? (
          <div className="evlist">
            {es.map(([id, node]) => (
              <div key={id}>{node}</div>
            ))}
          </div>
        ) : (
          <p className="empty">Vēl nav saglabātu sacensību</p>
        )}
      </section>
      <section className="sec" aria-labelledby="fav-f">
        <h2 className="sec-title" id="fav-f">
          Cīkstoņi
        </h2>
        {fs.length ? (
          <FighterTable rows={fs} />
        ) : (
          <p className="empty">Vēl nav saglabātu cīkstoņu</p>
        )}
      </section>
    </>
  );
}
