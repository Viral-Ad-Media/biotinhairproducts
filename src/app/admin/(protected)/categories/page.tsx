import type { Metadata } from "next";
import Link from "next/link";
import { sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { Notice, pageGuard } from "../../_components/ui";
import { SelectAll } from "../../_components/select-all";
import { bulkCategories, saveCategory } from "./actions";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage({ searchParams }: PageProps<"/admin/categories">) {
  await pageGuard("edit_others_posts");
  const sp = (await searchParams) as { notice?: string; error?: string; edit?: string };
  const cats = await db!.select().from(schema.category).orderBy(schema.category.name);
  const counts = Object.fromEntries((await db!.select({ c: schema.post.category, n: sql<number>`count(*)::int` }).from(schema.post).where(sql`status <> 'trash'`).groupBy(schema.post.category)).map((r) => [r.c, r.n]));
  const editing = cats.find((c) => c.slug === sp.edit);

  return (
    <div className="wrap">
      <h1 className="wp-heading-inline">{editing ? "Edit Category" : "Categories"}</h1>
      <hr className="wp-header-end" />
      {sp.notice && <Notice>{sp.notice}</Notice>}
      {sp.error && <Notice type="error">{sp.error}</Notice>}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 2fr) minmax(0, 3fr)", gap: 24 }} className="col-wrap">
        <div>
          <h2>{editing ? `Edit “${editing.name}”` : "Add New Category"}</h2>
          <form action={saveCategory.bind(null, editing?.slug ?? null)} key={editing?.slug ?? "new"}>
            <div className="rm-field">
              <label>Name</label>
              <input type="text" name="name" defaultValue={editing?.name} required style={{ width: "100%" }} />
              <p className="description">The name is how it appears on your site.</p>
            </div>
            <div className="rm-field">
              <label>Slug</label>
              <input type="text" name="slug" defaultValue={editing?.slug} style={{ width: "100%" }} />
              <p className="description">The URL-friendly version: /category/<em>slug</em>. Changing it adds a redirect from the old URL.</p>
            </div>
            <div className="rm-field">
              <label>Description</label>
              <textarea name="description" rows={4} defaultValue={editing?.description} style={{ width: "100%" }} />
              <p className="description">Shown on the category page and used as its meta description.</p>
            </div>
            <button className="button button-primary">{editing ? "Update" : "Add New Category"}</button>{" "}
            {editing && <Link href="/admin/categories">Cancel</Link>}
          </form>
        </div>
        <form action={bulkCategories} id="cat-form">
          <div className="tablenav top">
            <div className="actions">
              <select name="action" defaultValue="-1" aria-label="Bulk actions">
                <option value="-1">Bulk actions</option>
                <option value="delete">Delete</option>
              </select>
              <button className="button">Apply</button>
            </div>
            <div className="tablenav-pages">{cats.length} items</div>
          </div>
          <table className="wp-list-table widefat fixed striped">
            <thead>
              <tr>
                <td className="check-column"><SelectAll form="cat-form" name="cat" /></td>
                <th>Name</th>
                <th className="column-hide-mobile">Description</th>
                <th>Slug</th>
                <th style={{ width: 70 }}>Count</th>
              </tr>
            </thead>
            <tbody>
              {cats.map((c) => (
                <tr key={c.slug}>
                  <th className="check-column"><input type="checkbox" name="cat" value={c.slug} aria-label={`Select ${c.name}`} /></th>
                  <td>
                    <strong><Link className="row-title" href={`?edit=${c.slug}`}>{c.name}</Link></strong>
                    <div className="row-actions">
                      <span><Link href={`?edit=${c.slug}`}>Edit</Link></span>
                      <span><a href={`/category/${c.slug}`} target="_blank">View</a></span>
                    </div>
                  </td>
                  <td className="column-hide-mobile">{c.description || "—"}</td>
                  <td>{c.slug}</td>
                  <td><Link href={`/admin/posts?cat=${c.slug}`}>{counts[c.slug] ?? 0}</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="description">Deleting a category doesn&apos;t delete its posts; they move to the first remaining category.</p>
        </form>
      </div>
    </div>
  );
}
