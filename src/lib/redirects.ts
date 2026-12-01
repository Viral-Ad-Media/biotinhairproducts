import { eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";

type Rule = { id: number; destination: string; type: number };
let cache: { at: number; rules: Map<string, Rule> } | null = null;
const TTL = 60_000;

/** All redirects keyed by source path, cached in memory for a minute. */
export async function getRedirectRules() {
  if (!db) return new Map<string, Rule>();
  if (cache && Date.now() - cache.at < TTL) return cache.rules;
  try {
    const rows = await db.select({ id: schema.redirect.id, source: schema.redirect.source, destination: schema.redirect.destination, type: schema.redirect.type }).from(schema.redirect);
    cache = { at: Date.now(), rules: new Map(rows.map((r) => [r.source.toLowerCase(), r])) };
  } catch {
    cache = { at: Date.now(), rules: cache?.rules ?? new Map() };
  }
  return cache.rules;
}

export function clearRedirectCache() {
  cache = null;
}

export async function countRedirectHit(id: number) {
  if (!db) return;
  await db.update(schema.redirect).set({ hits: sql`${schema.redirect.hits} + 1`, lastHitAt: new Date() }).where(eq(schema.redirect.id, id));
}
