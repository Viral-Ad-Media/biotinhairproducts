import type { Metadata } from "next";
import Link from "next/link";
import { ne } from "drizzle-orm";
import { db, schema } from "@/db";
import { scoreAll } from "@/lib/admin/seo";
import { getOptions } from "@/lib/options";
import { can } from "@/lib/roles";
import { Notice, ScoreBadge, pageGuard } from "../../_components/ui";
import { reanalyzeAll } from "../posts/actions";

export const metadata: Metadata = { title: "SEO Analyzer ‹ Rank Math" };

/** Rank Math's SEO Analyzer: every post with its live score and the checks it still fails. */
export default async function SeoAnalyzer({ searchParams }: PageProps<"/admin/seo">) {
  const session = await pageGuard("edit_others_posts");
  const sp = (await searchParams) as { notice?: string; filter?: string };
  const { seo_min_score: min } = await getOptions();
  const posts = await db!.select().from(schema.post).where(ne(schema.post.status, "trash"));
  const results = scoreAll(posts);
  const rows = posts
    .map((p) => ({ p, r: results[p.slug], stale: p.seoScore !== results[p.slug].score }))
    .sort((a, b) => a.r.score - b.r.score);
  const good = rows.filter((x) => x.r.score >= min).length;
  const avg = rows.length ? Math.round(rows.reduce((a, x) => a + x.r.score, 0) / rows.length) : 0;
  const stale = rows.filter((x) => x.stale).length;
  const shown = sp.filter === "bad" ? rows.filter((x) => x.r.score < min) : rows;

  return (
    <div className="wrap">
      <h1 className="wp-heading-inline">Rank Math: SEO Analyzer</h1>
      <hr className="wp-header-end" />
      {sp.notice && <Notice>{sp.notice}</Notice>}
      {stale > 0 && <Notice type="warning">{stale} saved score{stale === 1 ? " is" : "s are"} out of date. Re-analyze to update the posts list.</Notice>}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 16, margin: "16px 0" }}>
        <div className="postbox" style={{ margin: 0 }}>
          <div className="inside" style={{ textAlign: "center" }}>
            <p className="description">Average score</p>
            <p style={{ fontSize: 28, margin: "6px 0", fontWeight: 600, color: avg >= min ? "#10ac84" : avg >= 50 ? "#e0a800" : "#ed5e5e" }}>{rows.length ? `${avg} / 100` : "—"}</p>
          </div>
        </div>
        <div className="postbox" style={{ margin: 0 }}>
          <div className="inside" style={{ textAlign: "center" }}>
            <p className="description">Ready to publish ({min}+)</p>
            <p style={{ fontSize: 28, margin: "6px 0", color: "#10ac84", fontWeight: 600 }}>{good} / {rows.length}</p>
          </div>
        </div>
        <div className="postbox" style={{ margin: 0 }}>
          <div className="inside" style={{ textAlign: "center" }}>
            <p className="description">Need work</p>
            <p style={{ fontSize: 28, margin: "6px 0", color: rows.length - good ? "#ed5e5e" : "#10ac84", fontWeight: 600 }}>{rows.length - good}</p>
          </div>
        </div>
      </div>

      <div className="tablenav top">
        <div className="actions">
          <ul className="subsubsub" style={{ margin: 0 }}>
            <li><Link href="/admin/seo" className={sp.filter !== "bad" ? "current" : ""}>All <span className="count">({rows.length})</span></Link></li>
            <li><Link href="/admin/seo?filter=bad" className={sp.filter === "bad" ? "current" : ""}>Under {min} <span className="count">({rows.length - good})</span></Link></li>
          </ul>
        </div>
        {can(session.user.role, "edit_others_posts") && (
          <form action={reanalyzeAll} className="alignright">
            <button className="button">Re-analyze all posts</button>
          </form>
        )}
      </div>

      <table className="wp-list-table widefat striped">
        <thead>
          <tr>
            <th className="column-title" style={{ width: "30%" }}>Post</th>
            <th style={{ width: 90 }}>Score</th>
            <th className="column-hide-mobile" style={{ width: "18%" }}>Focus keyword</th>
            <th>What to fix</th>
          </tr>
        </thead>
        <tbody>
          {shown.length === 0 && (
            <tr className="no-items"><td colSpan={4}>Every post scores {min} or more. 🎉</td></tr>
          )}
          {shown.map(({ p, r }) => {
            const failing = r.checks.filter((c) => c.result < 1).sort((a, b) => b.weight * (1 - b.result) - a.weight * (1 - a.result));
            return (
              <tr key={p.slug}>
                <td className="column-title">
                  <strong><Link className="row-title" href={`/admin/posts/${p.slug}`}>{p.title}</Link></strong>
                  <div className="description">{p.status === "published" ? "Published" : p.status[0].toUpperCase() + p.status.slice(1)} · {r.stats.words} words</div>
                </td>
                <td><ScoreBadge score={r.score} /></td>
                <td className="column-hide-mobile">{p.focusKeyword || <span style={{ color: "#b32d2e" }}>Not set</span>}</td>
                <td>
                  {failing.length === 0 ? (
                    <span style={{ color: "#10ac84" }}>All checks pass.</span>
                  ) : (
                    <ul style={{ margin: 0, paddingLeft: 0, listStyle: "none" }}>
                      {failing.slice(0, 4).map((c) => (
                        <li key={c.id} style={{ display: "flex", gap: 6, alignItems: "flex-start", marginBottom: 3 }}>
                          <span className={`rm-icon ${c.result > 0 ? "warn" : "fail"}`}>{c.result > 0 ? "!" : "×"}</span>
                          <span>{c.message}</span>
                        </li>
                      ))}
                      {failing.length > 4 && <li className="description">and {failing.length - 4} more in the editor</li>}
                    </ul>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
