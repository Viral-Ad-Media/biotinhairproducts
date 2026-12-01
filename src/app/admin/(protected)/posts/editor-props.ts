import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { AdminSession } from "@/lib/auth";
import { otherFocusKeywords, siteHost } from "@/lib/admin/seo";
import { getCategories } from "@/lib/categories";
import { getOptions } from "@/lib/options";
import { getProductsMap } from "@/lib/products";
import { can } from "@/lib/roles";
import { site } from "@/lib/site";
import type { EditorPost } from "../../_components/post-editor";

export async function editorProps(session: AdminSession, post: typeof schema.post.$inferSelect | null) {
  const [cats, tagRows, others, products, opts] = await Promise.all([
    getCategories(),
    db!.execute<{ tag: string }>(sql`select distinct unnest(tags) as tag from post order by 1`),
    otherFocusKeywords(post?.slug),
    getProductsMap(),
    getOptions(),
  ]);
  let autosave = null;
  let revisionCount = 0;
  if (post) {
    const revs = await db!
      .select()
      .from(schema.revision)
      .where(and(eq(schema.revision.objectType, "post"), eq(schema.revision.objectSlug, post.slug)));
    revisionCount = revs.filter((r) => r.kind === "revision").length;
    const a = revs.find((r) => r.kind === "autosave" && r.authorId === session.user.id && r.createdAt > post.updatedAt && (r.content !== post.content || r.title !== post.title));
    if (a) autosave = { title: a.title, content: a.content, createdAt: a.createdAt.toISOString() };
  }
  const editorPost: EditorPost | null = post && {
    ...post,
    publishedAt: post.publishedAt.toISOString(),
    updatedAt: post.updatedAt.toISOString(),
  };
  return {
    post: editorPost,
    categories: cats.map((c) => ({ slug: c.slug, name: c.name })),
    allTags: (tagRows.rows ?? []).map((r) => r.tag),
    otherFocusKeywords: others,
    products,
    siteUrl: site.url.replace(/\/$/, ""),
    siteHost: siteHost(),
    minScore: opts.seo_min_score,
    canPublish: can(session.user.role, "publish_posts"),
    autosave,
    autosaveInterval: opts.autosave_interval,
    revisionCount,
  };
}
