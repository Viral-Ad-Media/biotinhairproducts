import type { Metadata } from "next";
import Link from "next/link";
import { desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { fmtDate, pageGuard } from "../../_components/ui";
import { SelectAll } from "../../_components/select-all";
import { bulkPages } from "./actions";

export const metadata: Metadata = { title: "Pages" };

export default async function PagesList({ searchParams }: PageProps<"/admin/pages">) {
  await pageGuard("edit_pages");
  const sp = (await searchParams) as { post_status?: string };
  const trash = sp.post_status === "trash";
  const all = await db!.select().from(schema.page).orderBy(desc(schema.page.updatedAt));
  const rows = all.filter((p) => (trash ? p.status === "trash" : p.status !== "trash"));
  const users = Object.fromEntries((await db!.select({ id: schema.user.id, name: schema.user.name }).from(schema.user)).map((u) => [u.id, u.name]));
  return (
    <div className="wrap">
      <h1 className="wp-heading-inline">Pages</h1>
      <Link href="/admin/pages/new" className="page-title-action">Add New Page</Link>
      <hr className="wp-header-end" />
      <ul className="subsubsub">
        <li><Link href="/admin/pages" className={!trash ? "current" : ""}>All <span className="count">({all.filter((p) => p.status !== "trash").length})</span></Link></li>
        <li><Link href="/admin/pages?post_status=trash" className={trash ? "current" : ""}>Trash <span className="count">({all.filter((p) => p.status === "trash").length})</span></Link></li>
      </ul>
      <form action={bulkPages} id="pages-form">
        <input type="hidden" name="back" value={trash ? "?post_status=trash" : ""} />
        <div className="tablenav top">
          <div className="actions">
            <select name="action" defaultValue="-1" aria-label="Bulk actions">
              <option value="-1">Bulk actions</option>
              {trash ? (
                <>
                  <option value="untrash">Restore</option>
                  <option value="delete">Delete permanently</option>
                </>
              ) : (
                <option value="trash">Move to Trash</option>
              )}
            </select>
            <button className="button">Apply</button>
          </div>
          <div className="tablenav-pages">{rows.length} items</div>
        </div>
        <table className="wp-list-table widefat fixed striped">
          <thead>
            <tr>
              <td className="check-column"><SelectAll form="pages-form" name="page" /></td>
              <th>Title</th>
              <th className="column-author column-hide-mobile">Author</th>
              <th className="column-date">Date</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr className="no-items"><td colSpan={4}>No pages found.</td></tr>}
            {rows.map((p) => (
              <tr key={p.slug}>
                <th className="check-column"><input type="checkbox" name="page" value={p.slug} aria-label={`Select ${p.title}`} /></th>
                <td>
                  <strong>
                    <Link className="row-title" href={`/admin/pages/${p.slug}`}>{p.title}</Link>
                    {p.status === "draft" && <span className="post-state"> — Draft</span>}
                  </strong>
                  <div className="row-actions">
                    <span><Link href={`/admin/pages/${p.slug}`}>Edit</Link></span>
                    <span><a href={`/${p.slug}`} target="_blank">View</a></span>
                  </div>
                </td>
                <td className="column-hide-mobile">{users[p.authorId ?? ""] ?? "—"}</td>
                <td>{p.status === "published" ? "Published" : "Last Modified"}<br />{fmtDate(p.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </form>
    </div>
  );
}
