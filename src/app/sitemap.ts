import type { MetadataRoute } from "next";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCategories } from "@/lib/categories";
import { getPublishedPosts } from "@/lib/posts";
import { site } from "@/lib/site";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [posts, cats, pages] = await Promise.all([
    getPublishedPosts(),
    getCategories(),
    db ? db.select({ slug: schema.page.slug, updatedAt: schema.page.updatedAt }).from(schema.page).where(eq(schema.page.status, "published")).catch(() => []) : [],
  ]);
  return [
    { url: site.url, changeFrequency: "weekly", priority: 1 },
    { url: `${site.url}/blog`, changeFrequency: "weekly" },
    ...cats.map((c) => ({ url: `${site.url}/category/${c.slug}` })),
    ...pages.map((p) => ({ url: `${site.url}/${p.slug}`, lastModified: p.updatedAt })),
    ...posts.map((p) => ({ url: `${site.url}/${p.slug}`, lastModified: p.updatedAt })),
  ];
}
