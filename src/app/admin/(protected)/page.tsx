import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq, ne, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { getOptions } from "@/lib/options";
import { can, roleLabels } from "@/lib/roles";
import { Notice, ScoreBadge, fmtDateTime, pageGuard } from "../_components/ui";
import { QuickDraft } from "./quick-draft";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Dashboard({ searchParams }: PageProps<"/admin">) {
  const session = await pageGuard("read");
  const sp = (await searchParams) as { denied?: string };
  const role = session.user.role;
  const opts = await getOptions();
  const [postCounts, [{ pages }], commentCounts, recent, drafts, comments, seo] = await Promise.all([
    db!.select({ status: schema.post.status, n: sql<number>`count(*)::int` }).from(schema.post).groupBy(schema.post.status),
    db!.select({ pages: sql<number>`count(*)::int` }).from(schema.page).where(eq(schema.page.status, "published")),
    db!.select({ status: schema.comment.status, n: sql<number>`count(*)::int` }).from(schema.comment).groupBy(schema.comment.status),
    db!.select().from(schema.post).where(eq(schema.post.status, "published")).orderBy(desc(schema.post.publishedAt)).limit(5),
    db!.select().from(schema.post).where(eq(schema.post.status, "draft")).orderBy(desc(schema.post.updatedAt)).limit(4),
    db!.select().from(schema.comment).where(ne(schema.comment.status, "trash")).orderBy(desc(schema.comment.createdAt)).limit(4),
    db!
      .select({ avg: sql<number>`coalesce(round(avg(${schema.post.seoScore})), 0)::int`, low: sql<number>`count(*) filter (where coalesce(${schema.post.seoScore},0) < ${opts.seo_min_score})::int`, total: sql<number>`count(*)::int` })
      .from(schema.post)
      .where(ne(schema.post.status, "trash")),
  ]);
  const pc = Object.fromEntries(postCounts.map((r) => [r.status, r.n])) as Record<string, number>;
  const cc = Object.fromEntries(commentCounts.map((r) => [r.status, r.n])) as Record<string, number>;
  const lowest = await db!.select({ slug: schema.post.slug, title: schema.post.title, seoScore: schema.post.seoScore }).from(schema.post).where(ne(schema.post.status, "trash")).orderBy(sql`coalesce(${schema.post.seoScore}, 0)`).limit(5);

  return (
    <div className="wrap">
      <h1>Dashboard</h1>
      {sp.denied && <Notice type="error">Sorry, your role ({roleLabels[role]}) isn&apos;t allowed to open that screen.</Notice>}

      <div className="welcome-panel">
        <div className="welcome-panel-header">
          <h2>Welcome to {opts.blogname}!</h2>
          <p>Here are some links to get you started:</p>
        </div>
        <div className="welcome-panel-column-container">
          <div className="welcome-panel-column">
            <h3>Write your next post</h3>
            <p>Every post gets a live Rank Math score. Posts need {opts.seo_min_score}/100 to publish.</p>
            <Link href="/admin/posts/new">Add a new post</Link>
          </div>
          {can(role, "manage_products") && (
            <div className="welcome-panel-column">
              <h3>Add affiliate products</h3>
              <p>Upload a product image, set its link, design the card and drop it into any post.</p>
              <Link href="/admin/products/new">Add a product</Link>
            </div>
          )}
          {can(role, "manage_options") && (
            <div className="welcome-panel-column">
              <h3>Customize your site</h3>
              <p>Edit the header and footer menus, footer widgets and redirects.</p>
              <Link href="/admin/appearance/menus">Manage menus</Link>
            </div>
          )}
        </div>
      </div>

      <div id="dashboard-widgets">
        <div>
          <div className="postbox" id="dashboard_right_now">
            <div className="postbox-header"><h2 className="hndle">At a Glance</h2></div>
            <div className="inside">
              <ul>
                <li><Link href="/admin/posts?post_status=published">{pc.published ?? 0} Posts</Link></li>
                <li><Link href="/admin/pages">{pages} Pages</Link></li>
                <li><Link href="/admin/comments">{cc.approved ?? 0} Comments</Link></li>
                <li><Link href="/admin/comments?comment_status=pending">{cc.pending ?? 0} Comments in moderation</Link></li>
                <li><Link href="/admin/posts?post_status=draft">{pc.draft ?? 0} Drafts</Link></li>
                <li><Link href="/admin/posts?post_status=pending">{pc.pending ?? 0} Pending review</Link></li>
              </ul>
              <p className="description" style={{ marginTop: 12 }}>
                You&apos;re signed in as {session.user.name} ({roleLabels[role]}).
              </p>
            </div>
          </div>

          <div className="postbox" id="dashboard_activity">
            <div className="postbox-header"><h2 className="hndle">Activity</h2></div>
            <div className="inside">
              <div className="activity-block">
                <h3>Recently Published</h3>
                <ul>
                  {recent.map((p) => (
                    <li key={p.slug}>
                      <span>{fmtDateTime(p.publishedAt)}</span>
                      <Link href={`/admin/posts/${p.slug}`}>{p.title}</Link>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="activity-block">
                <h3>Recent Comments</h3>
                {comments.length === 0 ? (
                  <p className="description">No comments yet.</p>
                ) : (
                  <ul>
                    {comments.map((c) => (
                      <li key={c.id} style={{ display: "block" }}>
                        From <strong>{c.authorName}</strong> on <Link href={`/admin/comments?p=${c.postSlug}`}>{c.postSlug}</Link>{" "}
                        {c.status === "pending" && <span className="post-state">[Pending]</span>}
                        <br />
                        <span className="description">{c.content.slice(0, 120)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </div>

        <div>
          <div className="postbox">
            <div className="postbox-header"><h2 className="hndle">Rank Math Overview</h2></div>
            <div className="inside">
              <p style={{ display: "flex", gap: 16, alignItems: "center", fontSize: 14 }}>
                <span>Average SEO score</span> <ScoreBadge score={seo[0].total ? seo[0].avg : null} />
              </p>
              <p>
                {seo[0].low ? (
                  <Link href="/admin/posts?seo=bad">{seo[0].low} post{seo[0].low === 1 ? "" : "s"} under {opts.seo_min_score}</Link>
                ) : (
                  <>All {seo[0].total} posts score {opts.seo_min_score} or more. 🎉</>
                )}
              </p>
              <table className="wp-list-table widefat striped" style={{ tableLayout: "auto" }}>
                <thead><tr><th>Lowest scoring posts</th><th>Score</th></tr></thead>
                <tbody>
                  {lowest.map((p) => (
                    <tr key={p.slug}>
                      <td><Link href={`/admin/posts/${p.slug}`}>{p.title}</Link></td>
                      <td><ScoreBadge score={p.seoScore} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {can(role, "edit_others_posts") && <p><Link href="/admin/seo">Open the SEO Analyzer →</Link></p>}
            </div>
          </div>

          {can(role, "edit_posts") && (
            <div className="postbox" id="dashboard_quick_press">
              <div className="postbox-header"><h2 className="hndle">Quick Draft</h2></div>
              <div className="inside">
                <QuickDraft />
                {drafts.length > 0 && (
                  <div className="activity-block" style={{ marginTop: 16, borderBottom: 0 }}>
                    <h3>Your Recent Drafts</h3>
                    <ul>
                      {drafts.map((d) => (
                        <li key={d.slug}>
                          <Link href={`/admin/posts/${d.slug}`}>{d.title}</Link>
                          <span className="description">{fmtDateTime(d.updatedAt)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
