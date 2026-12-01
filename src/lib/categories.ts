import { asc } from "drizzle-orm";
import { cache } from "react";
import { db, schema } from "@/db";

/** The original four categories. Seeded into the category table; used as-is when there's no database. */
export const categories = {
  reviews: { name: "Reviews", description: "Honest looks at popular biotin shampoos." },
  benefit: { name: "Benefits", description: "What biotin can and can't do for your hair." },
  "where-to-buy": { name: "Where to Buy", description: "How to shop for biotin hair products safely." },
  "biotin-hair": { name: "Biotin & Hair", description: "Supplements, science and everyday hair care." },
} as const;

export type CategorySlug = keyof typeof categories;
export const isCategory = (s: string): s is CategorySlug => s in categories;

export type Category = { slug: string; name: string; description: string };
const fallback = (): Category[] => Object.entries(categories).map(([slug, c]) => ({ slug, ...c }));

/** Categories managed in Posts > Categories (falls back to the built-in four if the table can't be read). */
export const getCategories = cache(async (): Promise<Category[]> => {
  if (!db) return fallback();
  try {
    const rows = await db.select().from(schema.category).orderBy(asc(schema.category.name));
    return rows.length ? rows : fallback();
  } catch {
    return fallback();
  }
});

export async function getCategory(slug: string) {
  return (await getCategories()).find((c) => c.slug === slug) ?? null;
}
