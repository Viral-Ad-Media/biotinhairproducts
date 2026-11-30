import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, ilike, ne, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { fmtDateTime, pageGuard } from "../../_components/ui";
import { SelectAll } from "../../_components/select-all";
import { bulkComments } from "./actions";
import { CommentRowAction } from "./row-action";

export const metadata: Metadata = { title: "Comments" };

const tabs = [
  ["all", "All"],
  ["pending", "Pending"],
  ["approved", "Approved"],
  ["spam", "Spam"],
  ["trash", "Trash"],
] as const;

export default async function CommentsPage({ searchParams }: PageProps<"/admin/comments">) {
  await pageGuard("moderate_comments");
  const sp = (await searchParams) as { comment_status?: string; p?: string; s?: string };
  const status = sp.comment_status ?? "all";
  const conds: SQL[] = [status === "all" ? and(ne(schema.comment.status, "spam"), ne(schema.comment.status, "trash"))! : eq(schema.comment.status, status as "pending")];
  if (sp.p) conds.push(eq(schema.comment.postSlug, sp.p));
  if (sp.s) conds.push(or(ilike(schema.comment.content, `%${sp.s}%`), ilike(schema.comment.authorName, `%${sp.s}%`), ilike(schema.comment.authorEmail, `%${sp.s}%`))!);
  const [rows, counts, posts] = await Promise.all([
    db!.select().from(schema.comment).where(and(...conds)).orderBy(desc(schema.comment.createdAt)).limit(200),
    db!.select({ status: schema.comment.status, n: sql<number>`count(*)::int` }).from(schema.comment).groupBy(schema.comment.status),
    db!.select({ slug: schema.post.slug, title: schema.post.title }).from(schema.post),
  ]);
  const count = Object.fromEntries(counts.map((c) => [c.status, c.n])) as Record<string, number>;
  const titles = Object.fromEntries(posts.map((p) => [p.slug, p.title]));
  const back = `?${new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]).toString()}`;

  return (
    <div className="wrap">
      <h1 className="wp-heading-inline">Comments{sp.p && <> on “{titles[sp.p] ?? sp.p}”</>}</h1>
      <hr className="wp-header-end" />
      <ul className="subsubsub">
        {tabs.map(([k, l]) => (
          <li key={k}>
            <Link href={k === "all" ? "/admin/comments" : `/admin/comments?comment_status=${k}`} className={status === k ? "current" : ""}>
              {l} <span className="count">({k === "all" ? (count.pending ?? 0) + (count.approved ?? 0) : (count[k] ?? 0)})</span>
            </Link>
          </li>
        ))}
      </ul>
      <form className="search-box" action="/admin/comments">
        <input type="search" name="s" defaultValue={sp.s} aria-label="Search Comments" />
        <button className="button">Search Comments</button>
      </form>
      <form action={bulkComments} id="comments-form">
        <input type="hidden" name="back" value={back} />
        <div className="tablenav top">
          <div className="actions">
            <select name="action" defaultValue="-1" aria-label="Bulk actions">
              <option value="-1">Bulk actions</option>
              {status === "trash" ? (
                <>
                  <option value="untrash">Restore</option>
                  <option value="delete">Delete permanently</option>
                </>
              ) : status === "spam" ? (
                <>
                  <option value="unspam">Not spam</option>
                  <option value="delete">Delete permanently</option>
                </>
              ) : (
                <>
                  <option value="unapprove">Unapprove</option>
                  <option value="approve">Approve</option>
                  <option value="spam">Mark as spam</option>
                  <option value="trash">Move to Trash</option>
                </>
              )}
            </select>
            <button className="button">Apply</button>
          </div>
          <div className="tablenav-pages">{rows.length} items</div>
        </div>
        <table className="wp-list-table widefat fixed striped comments">
          <thead>
            <tr>
              <td className="check-column"><SelectAll form="comments-form" name="comment" /></td>
              <th style={{ width: "20%" }}>Author</th>
              <th>Comment</th>
              <th className="column-hide-mobile" style={{ width: "20%" }}>In response to</th>
              <th className="column-hide-mobile" style={{ width: "14%" }}>Submitted on</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr className="no-items"><td colSpan={5}>No comments found.</td></tr>}
            {rows.map((c) => (
              <tr key={c.id} style={c.status === "pending" ? { background: "#fef7f1", boxShadow: "inset 4px 0 0 #d63638" } : undefined}>
                <th className="check-column"><input type="checkbox" name="comment" value={c.id} aria-label={`Select comment by ${c.authorName}`} /></th>
                <td>
                  <strong>{c.authorName}</strong>
                  <br />
                  <a href={`mailto:${c.authorEmail}`}>{c.authorEmail}</a>
                  {c.ip && <><br /><span className="description">{c.ip}</span></>}
                </td>
                <td>
                  <p style={{ margin: 0, whiteSpace: "pre-line" }}>{c.content}</p>
                  <div className="row-actions">
                    {c.status === "pending" && <span><CommentRowAction id={c.id} action="approve" label="Approve" back={back} /></span>}
                    {c.status === "approved" && <span><CommentRowAction id={c.id} action="unapprove" label="Unapprove" back={back} /></span>}
                    {c.status !== "spam" && c.status !== "trash" && <span className="spam"><CommentRowAction id={c.id} action="spam" label="Spam" back={back} /></span>}
                    {c.status !== "trash" ? (
                      <span className="trash"><CommentRowAction id={c.id} action="trash" label="Trash" back={back} /></span>
                    ) : (
                      <span><CommentRowAction id={c.id} action="untrash" label="Restore" back={back} /></span>
                    )}
                    {(c.status === "trash" || c.status === "spam") && <span className="delete"><CommentRowAction id={c.id} action="delete" label="Delete Permanently" back={back} /></span>}
                  </div>
                </td>
                <td className="column-hide-mobile">
                  <Link href={`/admin/posts/${c.postSlug}`}>{titles[c.postSlug] ?? c.postSlug}</Link>
                  <br />
                  <a href={`/${c.postSlug}#comments`} target="_blank">View Post</a>
                </td>
                <td className="column-hide-mobile">{fmtDateTime(c.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </form>
    </div>
  );
}
