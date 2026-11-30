import type { Metadata } from "next";
import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { Notice, pageGuard } from "../../_components/ui";
import { SelectAll } from "../../_components/select-all";
import { bulkTags, renameTag } from "../categories/actions";

export const metadata: Metadata = { title: "Tags" };

export default async function TagsPage({ searchParams }: PageProps<"/admin/tags">) {
  await pageGuard("edit_others_posts");
  const sp = (await searchParams) as { notice?: string; error?: string; edit?: string; s?: string };
  const res = await db!.execute<{ tag: string; n: number }>(sql`select t as tag, count(*)::int as n from post, unnest(tags) t where status <> 'trash' group by t order by t`);
  const tags = res.rows.filter((t) => !sp.s || t.tag.includes(sp.s.toLowerCase()));

  return (
    <div className="wrap">
      <h1 className="wp-heading-inline">Tags</h1>
      <hr className="wp-header-end" />
      {sp.notice && <Notice>{sp.notice}</Notice>}
      {sp.error && <Notice type="error">{sp.error}</Notice>}
      <p className="description">Tags are added to posts in the post editor (or in bulk from Posts → Bulk actions → Edit). Here you can rename, merge and delete them.</p>
      <form className="search-box" action="/admin/tags">
        <input type="search" name="s" defaultValue={sp.s} aria-label="Search Tags" />
        <button className="button">Search Tags</button>
      </form>
      {sp.edit && (
        <form action={renameTag.bind(null, sp.edit)} className="postbox" style={{ padding: 12, maxWidth: 480, clear: "both" }}>
          <label>
            Rename “{sp.edit}” to <input type="text" name="name" defaultValue={sp.edit} required />
          </label>{" "}
          <button className="button button-primary">Update</button> <Link href="/admin/tags">Cancel</Link>
        </form>
      )}
      <form action={bulkTags} id="tag-form">
        <div className="tablenav top">
          <div className="actions">
            <select name="action" defaultValue="-1" aria-label="Bulk actions">
              <option value="-1">Bulk actions</option>
              <option value="delete">Delete</option>
              <option value="merge">Merge into…</option>
            </select>
            <input type="text" name="merge_into" placeholder="Tag to merge into" />
            <button className="button">Apply</button>
          </div>
          <div className="tablenav-pages">{tags.length} items</div>
        </div>
        <table className="wp-list-table widefat fixed striped">
          <thead>
            <tr>
              <td className="check-column"><SelectAll form="tag-form" name="tag" /></td>
              <th>Name</th>
              <th style={{ width: 90 }}>Count</th>
            </tr>
          </thead>
          <tbody>
            {tags.length === 0 && <tr className="no-items"><td colSpan={3}>No tags found.</td></tr>}
            {tags.map((t) => (
              <tr key={t.tag}>
                <th className="check-column"><input type="checkbox" name="tag" value={t.tag} aria-label={`Select ${t.tag}`} /></th>
                <td>
                  <strong><Link className="row-title" href={`?edit=${encodeURIComponent(t.tag)}`}>{t.tag}</Link></strong>
                  <div className="row-actions">
                    <span><Link href={`?edit=${encodeURIComponent(t.tag)}`}>Edit</Link></span>
                  </div>
                </td>
                <td><Link href={`/admin/posts?tag=${encodeURIComponent(t.tag)}`}>{t.n}</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </form>
    </div>
  );
}
