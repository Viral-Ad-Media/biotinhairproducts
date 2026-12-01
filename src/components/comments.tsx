import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getOptions } from "@/lib/options";
import { CommentForm } from "./comment-form";

/** Approved comments for a post plus the "Leave a Reply" form (moderated in /admin/comments). */
export async function Comments({ slug }: { slug: string }) {
  if (!db) return null;
  let comments: (typeof schema.comment.$inferSelect)[] = [];
  let open = true;
  try {
    [comments, { comments_open: open }] = await Promise.all([
      db.select().from(schema.comment).where(and(eq(schema.comment.postSlug, slug), eq(schema.comment.status, "approved"))).orderBy(asc(schema.comment.createdAt)),
      getOptions(),
    ]);
  } catch {
    return null;
  }
  if (!open && !comments.length) return null;
  return (
    <section id="comments" className="mt-12">
      {comments.length > 0 && (
        <>
          <h2 className="font-serif text-2xl text-ink">
            {comments.length} {comments.length === 1 ? "comment" : "comments"}
          </h2>
          <ol className="mt-6 space-y-6">
            {comments.map((c) => (
              <li key={c.id} className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-full bg-brand-50 font-semibold text-brand-600">{c.authorName.slice(0, 1).toUpperCase()}</span>
                  <div>
                    <p className="font-semibold text-ink">{c.authorName}</p>
                    <p className="text-xs text-muted">{c.createdAt.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}</p>
                  </div>
                </div>
                <p className="mt-3 whitespace-pre-line text-ink-soft">{c.content}</p>
              </li>
            ))}
          </ol>
        </>
      )}
      {open && <CommentForm slug={slug} />}
    </section>
  );
}
