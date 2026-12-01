import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";

export type PageRow = typeof schema.page.$inferSelect;

/** A published WordPress-style Page, served at /<slug> when no post has that slug. */
export async function getPublishedPage(slug: string): Promise<PageRow | null> {
  if (!db) return null;
  try {
    const [row] = await db.select().from(schema.page).where(and(eq(schema.page.slug, slug), eq(schema.page.status, "published"))).limit(1);
    return row ?? null;
  } catch {
    return null;
  }
}
