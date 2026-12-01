import { ne, isNotNull, and } from "drizzle-orm";
import { db, schema } from "@/db";
import { analyzeSeo, type SeoInput } from "@/lib/seo/analyze";
import { site } from "@/lib/site";

export const siteHost = () => {
  try {
    return new URL(site.url).hostname;
  } catch {
    return "biotinhairproducts.com";
  }
};

/** Focus keywords of every other post (lowercased), for the "not used before" check. */
export async function otherFocusKeywords(exceptSlug?: string | null) {
  if (!db) return [];
  const rows = await db
    .select({ slug: schema.post.slug, kw: schema.post.focusKeyword })
    .from(schema.post)
    .where(exceptSlug ? and(isNotNull(schema.post.focusKeyword), ne(schema.post.slug, exceptSlug)) : isNotNull(schema.post.focusKeyword));
  return rows.map((r) => r.kw!.toLowerCase().trim());
}

export async function scorePost(input: Omit<SeoInput, "otherFocusKeywords" | "siteHost">, exceptSlug?: string | null) {
  return analyzeSeo({ ...input, otherFocusKeywords: await otherFocusKeywords(exceptSlug), siteHost: siteHost() });
}

/** Scores every post at once (one query), keyed by slug. */
export function scoreAll(posts: (Omit<SeoInput, "otherFocusKeywords" | "siteHost"> & { slug: string })[]) {
  const kws = posts.map((p) => ({ slug: p.slug, kw: (p.focusKeyword ?? "").toLowerCase().trim() }));
  const host = siteHost();
  return Object.fromEntries(
    posts.map((p) => [
      p.slug,
      analyzeSeo({ ...p, siteHost: host, otherFocusKeywords: kws.filter((k) => k.slug !== p.slug && k.kw).map((k) => k.kw) }),
    ]),
  );
}
