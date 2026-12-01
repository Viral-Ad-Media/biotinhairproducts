"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import type { PostStatus } from "@/db/schema";
import { getUserSession, type AdminSession } from "@/lib/auth";
import { scorePost } from "@/lib/admin/seo";
import { renameRevisions, saveAutosave, saveRevision } from "@/lib/admin/revisions";
import { RESERVED_SLUGS, slugify, splitList } from "@/lib/admin/slug";
import { getCategories } from "@/lib/categories";
import { getOption } from "@/lib/options";
import { can } from "@/lib/roles";
import { groupLabels } from "@/lib/seo/analyze";

export type PostFormState = { error?: string; message?: string; failing?: string[]; score?: number; savedAt?: number };

/** Can this user edit this post at all? (Authors and contributors only their own.) */
function mayEdit(session: AdminSession, authorId: string | null | undefined) {
  return can(session.user.role, "edit_others_posts") || (can(session.user.role, "edit_posts") && authorId === session.user.id);
}

function readForm(form: FormData) {
  const title = String(form.get("title") ?? "").trim();
  return {
    title,
    slug: slugify(String(form.get("slug") || title)),
    excerpt: String(form.get("excerpt") ?? "").trim(),
    content: String(form.get("content") ?? "").replace(/\r\n/g, "\n").trim(),
    category: String(form.get("category") ?? ""),
    tags: [...new Set(splitList(form.get("tags")).map((t) => t.toLowerCase()))],
    coverImage: String(form.get("coverImage") ?? "").trim() || null,
    coverImageAlt: String(form.get("coverImageAlt") ?? "").trim() || null,
    focusKeyword: String(form.get("focusKeyword") ?? "").trim() || null,
    secondaryKeywords: splitList(form.get("secondaryKeywords")),
    seoTitle: String(form.get("seoTitle") ?? "").trim() || null,
    seoDescription: String(form.get("seoDescription") ?? "").trim() || null,
    showToc: form.get("showToc") === "on",
    publishedAt: new Date(String(form.get("publishedAt") || new Date().toISOString())),
  };
}

export async function savePost(originalSlug: string | null, _prev: PostFormState, form: FormData): Promise<PostFormState> {
  const session = await getUserSession();
  if (!session || !db || !can(session.user.role, "edit_posts")) return { error: "You are not allowed to edit posts." };
  const intent = String(form.get("intent") ?? "draft"); // draft | publish | pending | update
  const v = readForm(form);

  let existing: typeof schema.post.$inferSelect | undefined;
  if (originalSlug) {
    [existing] = await db.select().from(schema.post).where(eq(schema.post.slug, originalSlug)).limit(1);
    if (!existing) return { error: "This post no longer exists." };
    if (!mayEdit(session, existing.authorId)) return { error: "Sorry, you are not allowed to edit this post." };
  }

  if (!v.title) return { error: "Add a title." };
  if (!v.slug || RESERVED_SLUGS.has(v.slug)) return { error: `"${v.slug}" can't be used as a permalink. Pick another.` };
  const cats = await getCategories();
  if (!v.category && intent === "draft") v.category = cats[0]?.slug ?? "";
  if (!cats.some((c) => c.slug === v.category)) return { error: "Pick a category." };
  if (v.coverImage && !/^(\/|https:\/\/)/.test(v.coverImage)) return { error: "The featured image must be a /uploads/... path or an https URL." };
  if (Number.isNaN(v.publishedAt.getTime())) return { error: "Invalid publish date." };

  // Status the user asked for, limited by role. Contributors can only submit for review.
  let status: PostStatus;
  if (intent === "draft") status = "draft";
  else if (intent === "pending") status = "pending";
  else if (intent === "publish" || (intent === "update" && existing?.status === "published")) status = can(session.user.role, "publish_posts") ? "published" : "pending";
  else status = (existing?.status as PostStatus) ?? "draft";

  const seo = await scorePost(
    { title: v.title, seoTitle: v.seoTitle, seoDescription: v.seoDescription, excerpt: v.excerpt, slug: v.slug, content: v.content, focusKeyword: v.focusKeyword, secondaryKeywords: v.secondaryKeywords, coverImage: v.coverImage, coverImageAlt: v.coverImageAlt },
    originalSlug,
  );

  // Rank Math gate: nothing goes live (or for review) below the minimum score.
  const minScore = await getOption("seo_min_score");
  if ((status === "published" || status === "pending") && seo.score < minScore) {
    const failing = seo.checks
      .filter((c) => c.result < 1)
      .sort((a, b) => b.weight * (1 - b.result) - a.weight * (1 - a.result))
      .map((c) => `${groupLabels[c.group]}: ${c.message}`);
    return {
      error: `Not ${status === "published" ? "published" : "submitted"}: the SEO score is ${seo.score}/100 and posts need at least ${minScore}. Fix the items below (or Save Draft to keep your work).`,
      failing,
      score: seo.score,
    };
  }
  if (!v.excerpt && status !== "draft") return { error: "Add an excerpt (it's used on the blog listing and as the fallback meta description)." };

  const values = {
    ...v,
    excerpt: v.excerpt || "",
    status,
    seoScore: seo.score,
    updatedAt: new Date(),
    // First publish without an explicit date: publish now.
    publishedAt: status === "published" && existing?.status !== "published" && !form.get("publishedAt") ? new Date() : v.publishedAt,
  };
  try {
    if (existing) {
      await db.update(schema.post).set(values).where(eq(schema.post.slug, existing.slug));
      if (existing.slug !== v.slug) {
        await db.update(schema.comment).set({ postSlug: v.slug }).where(eq(schema.comment.postSlug, existing.slug));
        await renameRevisions("post", existing.slug, v.slug);
        // Keep the old URL working, like WordPress does.
        if (existing.status === "published")
          await db.insert(schema.redirect).values({ source: `/${existing.slug}`, destination: `/${v.slug}`, type: 301 }).onConflictDoNothing();
      }
    } else {
      await db.insert(schema.post).values({ ...values, authorId: session.user.id });
    }
  } catch {
    return { error: "Couldn't save. Is that permalink already used by another post?" };
  }
  await saveRevision("post", v.slug, { title: v.title, content: v.content, excerpt: v.excerpt, meta: revisionMeta(v) }, session.user.id);

  revalidatePath("/", "layout");
  if (originalSlug !== v.slug) redirect(`/admin/posts/${v.slug}?message=${status === "published" ? "published" : "saved"}`);
  const message =
    status === "published" ? (existing?.status === "published" ? "Post updated." : "Post published.") : status === "pending" ? "Post submitted for review." : "Post draft updated.";
  return { message, score: seo.score, savedAt: Date.now() };
}

const revisionMeta = (v: ReturnType<typeof readForm>) => ({
  category: v.category,
  tags: v.tags,
  coverImage: v.coverImage,
  coverImageAlt: v.coverImageAlt,
  focusKeyword: v.focusKeyword,
  secondaryKeywords: v.secondaryKeywords,
  seoTitle: v.seoTitle,
  seoDescription: v.seoDescription,
  showToc: v.showToc,
});

/** Autosave (every minute while typing). Stored as this author's autosave revision; the post itself isn't touched. */
export async function autosavePost(slug: string, form: FormData) {
  const session = await getUserSession();
  if (!session || !db || !can(session.user.role, "edit_posts")) return { ok: false };
  const [existing] = await db.select({ authorId: schema.post.authorId }).from(schema.post).where(eq(schema.post.slug, slug)).limit(1);
  if (!existing || !mayEdit(session, existing.authorId)) return { ok: false };
  const v = readForm(form);
  await saveAutosave("post", slug, { title: v.title, content: v.content, excerpt: v.excerpt, meta: revisionMeta(v) }, session.user.id);
  return { ok: true, at: Date.now() };
}

export async function restorePostRevision(slug: string, revisionId: number) {
  const session = await getUserSession();
  if (!session || !db) return;
  const [post] = await db.select().from(schema.post).where(eq(schema.post.slug, slug)).limit(1);
  const [rev] = await db.select().from(schema.revision).where(eq(schema.revision.id, revisionId)).limit(1);
  if (!post || !rev || rev.objectSlug !== slug || !mayEdit(session, post.authorId)) return;
  // Save the current state first so the restore can be undone.
  await saveRevision("post", slug, { title: post.title, content: post.content, excerpt: post.excerpt, meta: { category: post.category, tags: post.tags, coverImage: post.coverImage, coverImageAlt: post.coverImageAlt, focusKeyword: post.focusKeyword, secondaryKeywords: post.secondaryKeywords, seoTitle: post.seoTitle, seoDescription: post.seoDescription, showToc: post.showToc } }, session.user.id);
  const meta = (rev.meta ?? {}) as Partial<typeof post>;
  await db
    .update(schema.post)
    .set({
      title: rev.title,
      content: rev.content,
      excerpt: rev.excerpt ?? post.excerpt,
      ...(meta.category ? { category: meta.category } : {}),
      ...(meta.tags ? { tags: meta.tags } : {}),
      coverImage: meta.coverImage ?? post.coverImage,
      coverImageAlt: meta.coverImageAlt ?? post.coverImageAlt,
      focusKeyword: meta.focusKeyword ?? post.focusKeyword,
      secondaryKeywords: meta.secondaryKeywords ?? post.secondaryKeywords,
      seoTitle: meta.seoTitle ?? post.seoTitle,
      seoDescription: meta.seoDescription ?? post.seoDescription,
      // A restored version that falls below the SEO minimum goes back to draft.
      updatedAt: new Date(),
    })
    .where(eq(schema.post.slug, slug));
  const [after] = await db.select().from(schema.post).where(eq(schema.post.slug, slug)).limit(1);
  const seo = await scorePost(after, slug);
  const min = await getOption("seo_min_score");
  await db
    .update(schema.post)
    .set({ seoScore: seo.score, ...(after.status === "published" && seo.score < min ? { status: "draft" as const } : {}) })
    .where(eq(schema.post.slug, slug));
  revalidatePath("/", "layout");
  redirect(`/admin/posts/${slug}?message=restored`);
}

/** Bulk actions from the posts list (also used by the single-row Trash / Restore / Delete links). */
export async function bulkPosts(form: FormData) {
  const session = await getUserSession();
  if (!session || !db || !can(session.user.role, "edit_posts")) return;
  const action = String(form.get("action") || form.get("action2") || "");
  let slugs = form.getAll("post").map(String);
  if (!slugs.length || !action || action === "-1") redirect(String(form.get("back") || "/admin/posts"));

  const rows = await db.select().from(schema.post).where(inArray(schema.post.slug, slugs));
  slugs = rows.filter((r) => mayEdit(session, r.authorId)).map((r) => r.slug);
  let note = "";
  const minScore = await getOption("seo_min_score");

  if (action === "trash") {
    await db.update(schema.post).set({ status: "trash", updatedAt: new Date() }).where(inArray(schema.post.slug, slugs));
    note = `${slugs.length} post${slugs.length === 1 ? "" : "s"} moved to the Trash.`;
  } else if (action === "untrash") {
    await db.update(schema.post).set({ status: "draft", updatedAt: new Date() }).where(inArray(schema.post.slug, slugs));
    note = `${slugs.length} post${slugs.length === 1 ? "" : "s"} restored from the Trash.`;
  } else if (action === "delete") {
    await db.delete(schema.post).where(and(inArray(schema.post.slug, slugs), eq(schema.post.status, "trash")));
    await db.delete(schema.comment).where(inArray(schema.comment.postSlug, slugs));
    await db.delete(schema.revision).where(and(eq(schema.revision.objectType, "post"), inArray(schema.revision.objectSlug, slugs)));
    note = `${slugs.length} post${slugs.length === 1 ? "" : "s"} permanently deleted.`;
  } else if (action === "edit") {
    // Bulk Edit: category, add/remove tags, status.
    const category = String(form.get("bulk_category") ?? "");
    const addTags = splitList(form.get("bulk_add_tags")).map((t) => t.toLowerCase());
    const removeTags = new Set(splitList(form.get("bulk_remove_tags")).map((t) => t.toLowerCase()));
    const newStatus = String(form.get("bulk_status") ?? "");
    const cats = await getCategories();
    let blocked = 0;
    for (const r of rows.filter((r) => slugs.includes(r.slug))) {
      const tags = [...new Set([...r.tags.filter((t) => !removeTags.has(t)), ...addTags])];
      let status = r.status as PostStatus;
      if (newStatus === "published" && can(session.user.role, "publish_posts")) {
        if ((r.seoScore ?? 0) >= minScore) status = "published";
        else blocked++;
      } else if (newStatus === "draft" || newStatus === "pending") status = newStatus;
      await db
        .update(schema.post)
        .set({ tags, status, ...(cats.some((c) => c.slug === category) ? { category } : {}), updatedAt: new Date() })
        .where(eq(schema.post.slug, r.slug));
    }
    note = `${slugs.length} post${slugs.length === 1 ? "" : "s"} updated.${blocked ? ` ${blocked} weren't published because their SEO score is under ${minScore}.` : ""}`;
  } else if (action === "publish" || action === "draft") {
    if (action === "publish" && !can(session.user.role, "publish_posts")) redirect("/admin/posts");
    const ok = action === "draft" ? slugs : rows.filter((r) => slugs.includes(r.slug) && (r.seoScore ?? 0) >= minScore).map((r) => r.slug);
    if (ok.length) await db.update(schema.post).set({ status: action === "publish" ? "published" : "draft", updatedAt: new Date() }).where(inArray(schema.post.slug, ok));
    note = `${ok.length} post${ok.length === 1 ? "" : "s"} ${action === "publish" ? "published" : "switched to draft"}.${slugs.length - ok.length ? ` ${slugs.length - ok.length} skipped: SEO score under ${minScore}.` : ""}`;
  }
  revalidatePath("/", "layout");
  const back = String(form.get("back") || "/admin/posts");
  redirect(`${back}${back.includes("?") ? "&" : "?"}notice=${encodeURIComponent(note)}`);
}

/** Recomputes the cached SEO score of every post (Rank Math SEO > SEO Analyzer > Re-analyze). */
export async function reanalyzeAll() {
  const session = await getUserSession();
  if (!session || !db || !can(session.user.role, "edit_others_posts")) return;
  const { scoreAll } = await import("@/lib/admin/seo");
  const posts = await db.select().from(schema.post);
  const scores = scoreAll(posts);
  for (const p of posts) await db.update(schema.post).set({ seoScore: scores[p.slug].score }).where(eq(schema.post.slug, p.slug));
  revalidatePath("/admin", "layout");
  redirect("/admin/seo?notice=" + encodeURIComponent(`Re-analyzed ${posts.length} posts.`));
}
