"use server";

import { eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { requireCap } from "@/lib/auth";
import { slugify } from "@/lib/admin/slug";

const done = (msg: string, path = "/admin/categories") => {
  revalidatePath("/", "layout");
  redirect(`${path}?notice=${encodeURIComponent(msg)}`);
};

export async function saveCategory(original: string | null, form: FormData) {
  if (!(await requireCap("edit_others_posts")) || !db) return;
  const name = String(form.get("name") ?? "").trim();
  const slug = slugify(String(form.get("slug") || name));
  const description = String(form.get("description") ?? "").trim();
  if (!name || !slug) redirect("/admin/categories?error=" + encodeURIComponent("A name is required."));
  if (original) {
    await db.update(schema.category).set({ name, slug, description }).where(eq(schema.category.slug, original));
    if (original !== slug) {
      await db.update(schema.post).set({ category: slug }).where(eq(schema.post.category, original));
      await db.insert(schema.redirect).values({ source: `/category/${original}`, destination: `/category/${slug}`, type: 301 }).onConflictDoNothing();
    }
    done("Category updated.");
  }
  const res = await db.insert(schema.category).values({ slug, name, description }).onConflictDoNothing().returning();
  if (!res.length) redirect("/admin/categories?error=" + encodeURIComponent("A category with that slug already exists."));
  done("Category added.");
}

/** Deleting categories moves their posts to the first remaining category (WordPress uses "Uncategorized"). */
export async function bulkCategories(form: FormData) {
  if (!(await requireCap("edit_others_posts")) || !db) return;
  const slugs = form.getAll("cat").map(String);
  if (String(form.get("action")) !== "delete" || !slugs.length) redirect("/admin/categories");
  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(schema.category);
  if (slugs.length >= total) redirect("/admin/categories?error=" + encodeURIComponent("Keep at least one category."));
  await db.delete(schema.category).where(inArray(schema.category.slug, slugs));
  const [fallback] = await db.select().from(schema.category).orderBy(schema.category.name).limit(1);
  await db.update(schema.post).set({ category: fallback.slug }).where(inArray(schema.post.category, slugs));
  done(`${slugs.length} categor${slugs.length === 1 ? "y" : "ies"} deleted. Their posts moved to “${fallback.name}”.`);
}

export async function bulkTags(form: FormData) {
  if (!(await requireCap("edit_others_posts")) || !db) return;
  const tags = form.getAll("tag").map(String);
  const action = String(form.get("action"));
  if (!tags.length) redirect("/admin/tags");
  if (action === "delete") {
    for (const t of tags) await db.update(schema.post).set({ tags: sql`array_remove(${schema.post.tags}, ${t})` }).where(sql`${t} = any(${schema.post.tags})`);
    done(`${tags.length} tag${tags.length === 1 ? "" : "s"} deleted.`, "/admin/tags");
  }
  if (action === "merge") {
    const into = String(form.get("merge_into") ?? "").trim().toLowerCase();
    if (!into) redirect("/admin/tags?error=" + encodeURIComponent("Type the tag to merge into."));
    for (const t of tags) {
      await db
        .update(schema.post)
        .set({ tags: sql`array(select distinct unnest(array_append(array_remove(${schema.post.tags}, ${t}), ${into})))` })
        .where(sql`${t} = any(${schema.post.tags})`);
    }
    done(`Merged ${tags.length} tag${tags.length === 1 ? "" : "s"} into “${into}”.`, "/admin/tags");
  }
  redirect("/admin/tags");
}

export async function renameTag(from: string, form: FormData) {
  if (!(await requireCap("edit_others_posts")) || !db) return;
  const to = String(form.get("name") ?? "").trim().toLowerCase();
  if (to && to !== from) {
    await db
      .update(schema.post)
      .set({ tags: sql`array(select distinct unnest(array_replace(${schema.post.tags}, ${from}, ${to})))` })
      .where(sql`${from} = any(${schema.post.tags})`);
  }
  done("Tag updated.", "/admin/tags");
}
