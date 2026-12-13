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

/** Registration status (reg_status in the database). */
export type RegStatus = "pending" | "accepted" | "declined" | "withdrawn";
export const REG_STATUS: Record<RegStatus, string> = {
  pending: "Gaida",
  accepted: "Apstiprināts",
  declined: "Noraidīts",
  withdrawn: "Atsaukts",
};

/** Account and club approval (approval in the database). */
export type Approval = "pending" | "approved" | "rejected";
export const APPROVAL: Record<Approval, string> = {
  pending: "Gaida apstiprinājumu",
  approved: "Apstiprināts",
  rejected: "Noraidīts",
};

/** Fighter level (fighter_level in the database). */
export type FighterLevel = "amateur" | "pro";
export const LEVEL: Record<FighterLevel, string> = { amateur: "Amatieris", pro: "Profesionālis" };
