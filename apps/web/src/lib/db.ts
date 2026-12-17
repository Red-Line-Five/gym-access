// One entry point for both databases. Pages and actions only ever call asUser (through withGym in session.ts),
// so the same SQL runs on the demo database and on Supabase, with the same row-level security.
import { LIVE } from "./mode.ts";

export type Q = <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;

/** Run `fn` inside a transaction as this staff user (RLS applies). */
export async function asUser<T>(uid: string, fn: (q: Q) => Promise<T>): Promise<T> {
  if (LIVE) return (await import("./db-live.ts")).asUser(uid, fn);
  return (await import("./db-demo.ts")).asUser(uid, fn);
}

/** DEMO ONLY: pretend WhatsApp accepted these messages. In live mode the sender worker does this for real. */
export async function demoMarkSent(ids: string[]): Promise<void> {
  if (LIVE) throw new Error("Not available in live mode: the WhatsApp sender sends the queue.");
  return (await import("./db-demo.ts")).demoMarkSent(ids);
}
