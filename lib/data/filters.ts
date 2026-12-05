/**
 * Pure list filters shared by the adapter (server) and the list views (client), so both run the
 * prototype's exact rules. No data imports: safe in client bundles.
 */
export type FighterKey = { sport: string; w: string; hay: string };

/** The weight in effect: the prototype resets a weight the sport doesn't have to "all". */
export const effectiveWeight = (weights: string[], weight: string): string =>
  weight !== "all" && !weights.includes(weight) ? "all" : weight;

/** The prototype's viewFighters filter: sport, weight, and the query in name + club + country. */
export const matchFighter = (f: FighterKey, sport: string, w: string, q: string): boolean => {
  const qq = q.trim().toLowerCase();
  return (
    (sport === "all" || f.sport === sport) &&
    (w === "all" || f.w === w) &&
    (!qq || f.hay.toLowerCase().includes(qq))
  );
};

export type TeamSort = "wr" | "wins" | "ko" | "size";
export type SportFilter = "all" | "mma" | "boks" | "kik";
export const SPORT_FILTERS: SportFilter[] = ["all", "mma", "boks", "kik"];
export const TEAM_SORTS: TeamSort[] = ["wr", "wins", "ko", "size"];
