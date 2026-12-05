import type { Fighter } from "@/lib/data";
import { SPORTS, wr } from "@/lib/data";
import { wName } from "@/lib/domain/format";
import type { FighterRowData } from "./FighterTable";

export const fighterRow = (f: Fighter): FighterRowData => ({
  id: f.id,
  n: f.n,
  c: f.c,
  club: f.club,
  sport: SPORTS[f.sport],
  w: wName(f.w),
  rec: f.rec.join("-"),
  wr: wr(f),
});
