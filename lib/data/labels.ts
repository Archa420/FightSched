/** Latvian labels. No data imports: safe in client bundles. */
import type { Country, Sport, Stage } from "@/lib/demo/types";

export const SPORTS: Record<Sport, string> = { mma: "MMA", boks: "Bokss", kik: "Kikbokss" };
export const COUNTRY: Record<Country, string> = {
  LV: "Latvija",
  LT: "Lietuva",
  EE: "Igaunija",
  PL: "Polija",
};
export const STAGE: Record<Stage, string> = { QF: "Ceturtdaļfināls", SF: "Pusfināls", F: "Fināls" };

/** The sport filter's options (the prototype's sportPill), drawn as chips. */
export const SPORT_OPTS = [
  ["all", "Visi sporta veidi"],
  ["mma", "MMA"],
  ["boks", "Bokss"],
  ["kik", "Kikbokss"],
] as const;
