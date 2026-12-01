"use server";

import { eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { requireCap } from "@/lib/auth";
import { scoreAll } from "@/lib/admin/seo";
import { RESERVED_SLUGS } from "@/lib/admin/slug";
import { parseJsonExport, parseWxr } from "@/lib/admin/import";
import { clearRedirectCache } from "@/lib/redirects";

export type ImportState = { ok: boolean; message: string; details?: string[] } | null;

/** Imports a WordPress WXR file or this site's JSON export. Existing items are skipped unless "overwrite" is ticked. */
export async function runImport(_prev: ImportState, form: FormData): Promise<ImportState> {
  const session = await requireCap("manage_options");
  if (!session || !db) return { ok: false, message: "You can't import." };
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { ok: false, message: "Choose a file to import." };
  const overwrite = form.get("overwrite") === "1";
  const asDraft = form.get("as_draft") === "1";
  const raw = await file.text();
  const details: string[] = [];
  const touched: string[] = [];

  try {
    const isXml = raw.trimStart().startsWith("<");
    const b = isXml ? parseWxr(raw) : parseJsonExport(raw);
    const author = session.user.id;

    if (b.categories.length) {
      const q = db.insert(schema.category).values(b.categories as (typeof schema.category.$inferInsert)[]);
      await (overwrite ? q.onConflictDoUpdate({ target: schema.category.slug, set: { name: sql`excluded.name`, description: sql`excluded.description` } }) : q.onConflictDoNothing());
      details.push(`${b.categories.length} categories`);
    }

    let posts = 0, skipped = 0;
    for (const p of b.posts as (typeof schema.post.$inferInsert)[]) {
      if (RESERVED_SLUGS.has(p.slug)) { skipped++; continue; }
      const row = { ...p, status: asDraft && p.status === "published" ? "draft" as const : p.status, authorId: p.authorId ?? author, seoScore: null };
      const q = db.insert(schema.post).values(row);
      const res = await (overwrite ? q.onConflictDoUpdate({ target: schema.post.slug, set: { ...row, slug: undefined } }) : q.onConflictDoNothing()).returning({ slug: schema.post.slug });
      if (res.length) { posts++; touched.push(p.slug); } else skipped++;
    }
    if (b.posts.length) details.push(`${posts} posts${skipped ? ` (${skipped} already existed and were skipped)` : ""}`);

    let pages = 0;
    for (const p of b.pages as (typeof schema.page.$inferInsert)[]) {
      if (RESERVED_SLUGS.has(p.slug)) continue;
      const row = { ...p, status: asDraft && p.status === "published" ? "draft" as const : p.status, authorId: p.authorId ?? author };
      const q = db.insert(schema.page).values(row);
      const res = await (overwrite ? q.onConflictDoUpdate({ target: schema.page.slug, set: { ...row, slug: undefined } }) : q.onConflictDoNothing()).returning({ slug: schema.page.slug });
      pages += res.length;
    }
    if (b.pages.length) details.push(`${pages} pages`);

    // Comments only for posts this import created or replaced, so re-running an import doesn't duplicate them.
    const comments = (b.comments as (typeof schema.comment.$inferInsert)[]).filter((c) => touched.includes(c.postSlug));
    if (comments.length) {
      if (overwrite) await db.delete(schema.comment).where(inArray(schema.comment.postSlug, [...new Set(comments.map((c) => c.postSlug))]));
      for (let i = 0; i < comments.length; i += 200) await db.insert(schema.comment).values(comments.slice(i, i + 200));
      details.push(`${comments.length} comments`);
    }

    const media = (b.media as (typeof schema.media.$inferInsert)[]).filter((m) => m.url);
    if (media.length) {
      for (let i = 0; i < media.length; i += 100) await db.insert(schema.media).values(media.slice(i, i + 100)).onConflictDoNothing();
      details.push(`${media.length} media records`);
    }

    if (!isXml) {
      const j = b as ReturnType<typeof parseJsonExport>;
      for (const p of j.products as (typeof schema.product.$inferInsert)[]) {
        const q = db.insert(schema.product).values(p);
        await (overwrite ? q.onConflictDoUpdate({ target: schema.product.id, set: { ...p, id: undefined } }) : q.onConflictDoNothing());
      }
      if (j.products.length) {
        await db.execute(sql`select setval(pg_get_serial_sequence('product', 'id'), greatest((select max(id) from product), 1))`);
        details.push(`${j.products.length} products`);
      }
      if (j.redirects.length) {
        const q = db.insert(schema.redirect).values(j.redirects as (typeof schema.redirect.$inferInsert)[]);
        await (overwrite ? q.onConflictDoUpdate({ target: schema.redirect.source, set: { destination: sql`excluded.destination`, type: sql`excluded.type` } }) : q.onConflictDoNothing());
        clearRedirectCache();
        details.push(`${j.redirects.length} redirects`);
      }
      if (j.settings.length && overwrite) {
        for (const s of j.settings) await db.insert(schema.setting).values(s).onConflictDoUpdate({ target: schema.setting.key, set: { value: s.value } });
        details.push(`${j.settings.length} settings`);
      }
    }

    // Score the imported posts with the Rank Math checks.
    if (touched.length) {
      const all = await db.select().from(schema.post);
      const scores = scoreAll(all);
      for (const slug of touched) await db.update(schema.post).set({ seoScore: scores[slug].score }).where(eq(schema.post.slug, slug));
      const low = touched.filter((s) => scores[s].score < 80).length;
      if (low) details.push(`${low} imported post${low === 1 ? "" : "s"} score under 80 and need SEO work before publishing`);
    }
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : "The file couldn't be read." };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: details.length ? "Import finished." : "Nothing to import in that file.", details };
}
