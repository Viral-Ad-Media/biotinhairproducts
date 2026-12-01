/**
 * Runs on every build (see "build" in package.json):
 * 1. applies any pending migrations in ./drizzle, so the tables always match the code;
 * 2. imports content/posts only when the post table is empty (a fresh database), so posts
 *    edited or deleted in /admin are never brought back by a later deploy;
 * 3. fills in the categories and the media library (public/uploads) if they're missing, and gives
 *    posts that have never had SEO fields (no focus keyword) the optimized copy from content/posts.
 * Skipped when DATABASE_URL isn't set (the site then serves content/posts directly).
 * A failure is logged loudly but doesn't stop the build: the public pages fall back to
 * content/posts, while /admin needs the tables, so check the build log if it says "FAILED".
 */
import "dotenv/config";
import { and, eq, isNull, sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/neon-http/migrator";
import { db, schema } from "../src/db";
import { readPostFiles } from "../src/lib/posts";
import { scoreAll } from "../src/lib/admin/seo";
import { categories } from "../src/lib/categories";
import uploads from "../src/lib/uploads-manifest.json";

async function main() {
  if (!db) {
    console.log("[db] DATABASE_URL not set; skipping migrations.");
    return;
  }
  await migrate(db, { migrationsFolder: "drizzle" });
  console.log("[db] Migrations applied.");

  await db
    .insert(schema.category)
    .values(Object.entries(categories).map(([slug, c]) => ({ slug, name: c.name, description: c.description })))
    .onConflictDoNothing({ target: schema.category.slug });

  for (let i = 0; i < uploads.length; i += 100) {
    await db
      .insert(schema.media)
      .values(
        uploads.slice(i, i + 100).map((u) => ({
          url: u.url,
          filename: u.filename,
          mimeType: u.mimeType,
          size: u.size,
          width: u.width,
          height: u.height,
          createdAt: new Date(`${u.date.replace("/", "-")}-01T00:00:00Z`),
        })),
      )
      .onConflictDoNothing({ target: schema.media.url });
  }

  const posts = await readPostFiles();
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(schema.post);
  if (count === 0) {
    await db.insert(schema.post).values(posts).onConflictDoNothing({ target: schema.post.slug });
    console.log(`[db] Fresh database: imported ${posts.length} posts from content/posts.`);
    await scoreUnscored();
    return;
  }
  // Posts imported before the SEO fields existed get the SEO-optimized version once.
  let upgraded = 0;
  for (const p of posts) {
    if (!p.focusKeyword) continue;
    const res = await db
      .update(schema.post)
      .set({
        content: p.content,
        excerpt: p.excerpt,
        tags: p.tags,
        coverImageAlt: p.coverImageAlt,
        focusKeyword: p.focusKeyword,
        secondaryKeywords: p.secondaryKeywords,
        seoTitle: p.seoTitle,
        seoDescription: p.seoDescription,
        updatedAt: p.updatedAt,
        seoScore: null,
      })
      .where(and(eq(schema.post.slug, p.slug), isNull(schema.post.focusKeyword)))
      .returning({ slug: schema.post.slug });
    upgraded += res.length;
  }
  console.log(`[db] post table has ${count} rows; not seeding.${upgraded ? ` Added SEO fields to ${upgraded} posts.` : ""}`);
  await scoreUnscored();
}

/** Fills in the cached Rank Math score for posts that don't have one yet. */
async function scoreUnscored() {
  if (!db) return;
  const all = await db.select().from(schema.post);
  if (!all.some((p) => p.seoScore == null)) return;
  const scores = scoreAll(all);
  let n = 0;
  for (const p of all) {
    if (p.seoScore != null) continue;
    await db.update(schema.post).set({ seoScore: scores[p.slug].score }).where(eq(schema.post.slug, p.slug));
    n++;
  }
  console.log(`[db] Scored ${n} posts with the Rank Math checks.`);
}

main().catch((e) => {
  console.error("[db] Migration FAILED. Public pages will serve content/posts; /admin needs the tables.", e);
});
