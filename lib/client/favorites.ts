"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Same key and shape as the prototype: localStorage "cinu-fav" = {f: fighterIds, e: eventIds}. */
export const FAV_KEY = "cinu-fav";
export type FavKind = "f" | "e";
type Fav = { f: string[]; e: string[] };

const EMPTY: Fav = { f: [], e: [] };
let cache: { raw: string | null; value: Fav } = { raw: null, value: EMPTY };
const listeners = new Set<() => void>();

function read(): Fav {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(FAV_KEY);
  } catch {}
  if (raw === cache.raw) return cache.value;
  let value = EMPTY;
  try {
    value = { ...EMPTY, ...(JSON.parse(raw ?? "null") || EMPTY) };
  } catch {}
  cache = { raw, value };
  return value;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (ev: StorageEvent) => ev.key === FAV_KEY && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function useFavorites() {
  const fav = useSyncExternalStore(subscribe, read, () => EMPTY);
  const isFav = useCallback((k: FavKind, id: string) => fav[k].includes(id), [fav]);
  const toggle = useCallback((k: FavKind, id: string) => {
    const cur = read();
    const next = {
      ...cur,
      [k]: cur[k].includes(id) ? cur[k].filter((x) => x !== id) : [...cur[k], id],
    };
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify(next));
    } catch {}
    listeners.forEach((l) => l());
  }, []);
  return { fav, isFav, toggle };
}
