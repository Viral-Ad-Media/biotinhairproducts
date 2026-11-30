import type { Metadata } from "next";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { diffLines } from "@/lib/admin/diff";
import { getRevisions } from "@/lib/admin/revisions";
import { fmtDateTime, pageGuard } from "../../../../_components/ui";
import { restorePostRevision } from "../../actions";

export const metadata: Metadata = { title: "Revisions" };

export default async function RevisionsPage({ params, searchParams }: PageProps<"/admin/posts/[slug]/revisions">) {
  await pageGuard("edit_posts");
  const { slug } = await params;
  const sp = (await searchParams) as { revision?: string };
  const [post] = await db!.select().from(schema.post).where(eq(schema.post.slug, slug)).limit(1);
  if (!post) notFound();
  const revisions = await getRevisions("post", slug);
  const users = Object.fromEntries((await db!.select({ id: schema.user.id, name: schema.user.name }).from(schema.user)).map((u) => [u.id, u.name]));
  const selected = revisions.find((r) => String(r.id) === sp.revision) ?? revisions[0];
  const rows = selected ? diffLines(selected.content, post.content) : [];
  const changed = rows.filter((r) => r.type !== "same").length;

  return (
    <div className="wrap">
      <h1>
        Compare Revisions of “<Link href={`/admin/posts/${slug}`}>{post.title}</Link>”
      </h1>
      <p>
        <Link href={`/admin/posts/${slug}`}>← Go to editor</Link>
      </p>
      {revisions.length === 0 ? (
        <div className="notice notice-info"><p>No revisions yet. A revision is saved every time this post is saved.</p></div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "260px minmax(0,1fr)", gap: 20 }} className="revisions-layout">
          <div className="postbox" style={{ minWidth: 0 }}>
            <div className="postbox-header"><h2 className="hndle">Revisions ({revisions.length})</h2></div>
            <ul style={{ listStyle: "none", margin: 0, padding: 0, maxHeight: 600, overflow: "auto" }}>
              {revisions.map((r) => (
                <li key={r.id} style={{ borderBottom: "1px solid #f0f0f1", background: r.id === selected?.id ? "#f0f6fc" : undefined }}>
                  <Link href={`?revision=${r.id}`} style={{ display: "block", padding: "8px 12px", textDecoration: "none" }}>
                    <strong>{r.kind === "autosave" ? "Autosave" : "Revision"}</strong> by {users[r.authorId ?? ""] ?? "Unknown"}
                    <br />
                    <span className="description">{fmtDateTime(r.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div style={{ minWidth: 0 }}>
            {selected && (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 10 }}>
                  <p style={{ margin: 0 }}>
                    <strong>{selected.kind === "autosave" ? "Autosave" : "Revision"}</strong> from {fmtDateTime(selected.createdAt)} (left) compared with the current post (right). {changed} changed line{changed === 1 ? "" : "s"}.
                  </p>
                  <form action={restorePostRevision.bind(null, slug, selected.id)}>
                    <button className="button button-primary">Restore This {selected.kind === "autosave" ? "Autosave" : "Revision"}</button>
                  </form>
                </div>
                {selected.title !== post.title && (
                  <table className="diff" style={{ marginBottom: 10 }}>
                    <tbody>
                      <tr>
                        <td className="del">Title: {selected.title}</td>
                        <td className="ins">Title: {post.title}</td>
                      </tr>
                    </tbody>
                  </table>
                )}
                <table className="diff">
                  <colgroup>
                    <col style={{ width: "50%" }} />
                    <col style={{ width: "50%" }} />
                  </colgroup>
                  <tbody>
                    {rows.map((r, i) =>
                      r.type === "same" ? (
                        <tr key={i}>
                          <td>{r.left}</td>
                          <td>{r.right}</td>
                        </tr>
                      ) : (
                        <tr key={i}>
                          <td className={r.left || r.type !== "ins" ? "del" : ""}>{r.left && <del>{r.left}</del>}</td>
                          <td className={r.right || r.type !== "del" ? "ins" : ""}>{r.right && <ins>{r.right}</ins>}</td>
                        </tr>
                      ),
                    )}
                  </tbody>
                </table>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
