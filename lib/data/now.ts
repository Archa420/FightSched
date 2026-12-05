import "server-only";
import { io } from "next/cache";

/**
 * The request's "now". Call only where dynamic output is allowed (inside <Suspense>).
 * DEMO_NOW (ISO time) pins the clock for e2e and screenshot runs; it is unset in production.
 */
export async function getNow(): Promise<Date> {
  await io();
  const pinned = process.env.DEMO_NOW;
  return pinned ? new Date(pinned) : new Date();
}
