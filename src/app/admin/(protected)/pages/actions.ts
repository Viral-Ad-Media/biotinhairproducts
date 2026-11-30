"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { requireCap } from "@/lib/auth";
import { saveRevision } from "@/lib/admin/revisions";
import { RESERVED_SLUGS, slugify } from "@/lib/admin/slug";

export type PageFormState = { error?: string; message?: string };

export async function savePage(original: string | null, _prev: PageFormState, form: FormData): Promise<PageFormState> {
  const session = await requireCap("edit_pages");
  if (!session || !db) return { error: "Sorry, you are not allowed to edit pages." };
  const title = String(form.get("title") ?? "").trim();
  const slug = slugify(String(form.get("slug") || title));
  const content = String(form.get("content") ?? "").replace(/\r\n/g, "\n").trim();
  const status = form.get("intent") === "publish" ? "published" : "draft";
  if (!title) return { error: "Add a title." };
  if (!slug || RESERVED_SLUGS.has(slug)) return { error: `"${slug}" can't be used as a permalink.` };
  const [clash] = await db.select({ slug: schema.post.slug }).from(schema.post).where(eq(schema.post.slug, slug)).limit(1);
  if (clash) return { error: `A post already uses /${slug}. Pick another permalink.` };
  const values = {
    title,
    slug,
    content,
    status: status as "published" | "draft",
    seoTitle: String(form.get("seoTitle") ?? "").trim() || null,
    seoDescription: String(form.get("seoDescription") ?? "").trim() || null,
    updatedAt: new Date(),
  };
  try {
    if (original) await db.update(schema.page).set(values).where(eq(schema.page.slug, original));
    else await db.insert(schema.page).values({ ...values, authorId: session.user.id, publishedAt: new Date() });
  } catch {
    return { error: "Couldn't save. Is that permalink already used by another page?" };
  }
  await saveRevision("page", slug, { title, content }, session.user.id);
  revalidatePath("/", "layout");
  if (original !== slug) redirect(`/admin/pages/${slug}?message=1`);
  return { message: status === "published" ? "Page updated." : "Page draft updated." };
}

export async function bulkPages(form: FormData) {
  if (!(await requireCap("edit_pages")) || !db) return;
  const action = String(form.get("action"));
  const slugs = form.getAll("page").map(String);
  if (slugs.length) {
    if (action === "trash") await db.update(schema.page).set({ status: "trash" }).where(inArray(schema.page.slug, slugs));
    if (action === "untrash") await db.update(schema.page).set({ status: "draft" }).where(inArray(schema.page.slug, slugs));
    if (action === "delete") await db.delete(schema.page).where(and(inArray(schema.page.slug, slugs), eq(schema.page.status, "trash")));
  }
  revalidatePath("/", "layout");
  redirect(`/admin/pages${String(form.get("back") ?? "")}`);
}
