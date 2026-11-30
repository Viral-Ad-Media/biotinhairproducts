import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, ilike, inArray, ne, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCategories } from "@/lib/categories";
import { getOption } from "@/lib/options";
import { can } from "@/lib/roles";
import { Notice, Pagination, ScoreBadge, fmtDate, pageGuard, withParams } from "../../_components/ui";
import { bulkPosts } from "./actions";
import { BulkBar, RowAction } from "./bulk-bar";

export const metadata: Metadata = { title: "Posts" };

const statusNames: Record<string, string> = { published: "Published", draft: "Draft", pending: "Pending", trash: "Trash" };

export default async function PostsPage({ searchParams }: PageProps<"/admin/posts">) {
  const session = await pageGuard("edit_posts");
  const sp = (await searchParams) as Record<string, string | undefined>;
  const status = sp.post_status ?? "all";
  const s = sp.s?.trim() ?? "";
  const cat = sp.cat ?? "";
  const tag = sp.tag ?? "";
  const seo = sp.seo ?? "";
  const mine = sp.author === "me";
  const page = Math.max(1, Number(sp.paged) || 1);
  const perPage = 20;
  const minScore = await getOption("seo_min_score");
  const onlyOwn = !can(session.user.role, "edit_others_posts");

  const conds: SQL[] = [];
  if (status === "all") conds.push(ne(schema.post.status, "trash"));
  else conds.push(eq(schema.post.status, status as "draft"));
  if (s) conds.push(or(ilike(schema.post.title, `%${s}%`), ilike(schema.post.content, `%${s}%`))!);
  if (cat) conds.push(eq(schema.post.category, cat));
  if (tag) conds.push(sql`${tag} = any(${schema.post.tags})`);
  if (seo === "good") conds.push(sql`${schema.post.seoScore} >= ${minScore}`);
  if (seo === "bad") conds.push(sql`coalesce(${schema.post.seoScore}, 0) < ${minScore}`);
  if (seo === "nokw") conds.push(sql`coalesce(${schema.post.focusKeyword}, '') = ''`);
  if (mine || onlyOwn) conds.push(eq(schema.post.authorId, session.user.id));

  const [rows, counts, cats, users] = await Promise.all([
    db!.select().from(schema.post).where(and(...conds)).orderBy(desc(schema.post.publishedAt)),
    db!
      .select({ status: schema.post.status, n: sql<number>`count(*)::int` })
      .from(schema.post)
      .where(onlyOwn ? eq(schema.post.authorId, session.user.id) : undefined)
      .groupBy(schema.post.status),
    getCategories(),
    db!.select({ id: schema.user.id, name: schema.user.name }).from(schema.user),
  ]);
  const commentCounts = rows.length
    ? await db!
        .select({ slug: schema.comment.postSlug, status: schema.comment.status, n: sql<number>`count(*)::int` })
        .from(schema.comment)
        .where(inArray(schema.comment.postSlug, rows.map((r) => r.slug)))
        .groupBy(schema.comment.postSlug, schema.comment.status)
    : [];
  const count = Object.fromEntries(counts.map((c) => [c.status, c.n])) as Record<string, number>;
  const total = Object.entries(count).filter(([k]) => k !== "trash").reduce((a, [, n]) => a + n, 0);
  const shown = rows.slice((page - 1) * perPage, page * perPage);
  const catName = Object.fromEntries(cats.map((c) => [c.slug, c.name]));
  const userName = Object.fromEntries(users.map((u) => [u.id, u.name]));
  const params = { post_status: sp.post_status, s: sp.s, cat: sp.cat, tag: sp.tag, seo: sp.seo, author: sp.author };
  const back = withParams("/admin/posts", params, { paged: page > 1 ? page : undefined });

  const links = [
    { key: "all", label: "All", count: total },
    ...(["published", "draft", "pending", "trash"] as const).filter((k) => count[k]).map((k) => ({ key: k, label: statusNames[k], count: count[k] })),
  ];

  return (
    <div className="wrap">
      <h1 className="wp-heading-inline">Posts</h1>
      <Link href="/admin/posts/new" className="page-title-action">Add New Post</Link>
      {s && <span className="subtitle" style={{ marginLeft: 8, color: "#50575e" }}>Search results for: <strong>{s}</strong></span>}
      <hr className="wp-header-end" />
      {sp.notice && <Notice>{sp.notice}</Notice>}

      <ul className="subsubsub">
        {links.map((l) => (
          <li key={l.key}>
            <Link href={l.key === "all" ? "/admin/posts" : `/admin/posts?post_status=${l.key}`} className={status === l.key ? "current" : ""}>
              {l.label} <span className="count">({l.count})</span>
            </Link>
          </li>
        ))}
        <li>
          <Link href={`/admin/posts?seo=bad`} className={seo === "bad" ? "current" : ""}>SEO under {minScore}</Link>
        </li>
      </ul>

      <form className="search-box" action="/admin/posts">
        {sp.post_status && <input type="hidden" name="post_status" value={sp.post_status} />}
        <label className="screen-reader-text" htmlFor="post-search-input" style={{ position: "absolute", left: -9999 }}>Search Posts:</label>
        <input type="search" id="post-search-input" name="s" defaultValue={s} />
        <button className="button">Search Posts</button>
      </form>

      <form id="posts-filter-get" action="/admin/posts">
        {sp.post_status && <input type="hidden" name="post_status" value={sp.post_status} />}
        {s && <input type="hidden" name="s" value={s} />}
      </form>
      <form action={bulkPosts} id="posts-filter">
        <input type="hidden" name="back" value={back} />
        <BulkBar
          canPublish={can(session.user.role, "publish_posts")}
          trash={status === "trash"}
          categories={cats.map((c) => ({ slug: c.slug, name: c.name }))}
          filters={
            <>
              <FilterSelect name="cat" value={cat} label="All Categories" options={cats.map((c) => [c.slug, c.name])} />
              <FilterSelect
                name="seo"
                value={seo}
                label="All SEO Scores"
                options={[
                  ["good", `Good (${minScore}+)`],
                  ["bad", `Needs work (<${minScore})`],
                  ["nokw", "No focus keyword"],
                ]}
              />
            </>
          }
          pagination={<Pagination total={rows.length} page={page} perPage={perPage} href={(p) => withParams("/admin/posts", params, { paged: p })} />}
        />

        <table className="wp-list-table widefat fixed striped table-view-list posts">
          <thead>
            <tr>
              <td className="check-column">
                <input type="checkbox" aria-label="Select All" data-select-all />
              </td>
              <th className="column-title">Title</th>
              <th className="column-author column-hide-mobile">Author</th>
              <th className="column-categories column-hide-mobile">Categories</th>
              <th className="column-tags column-hide-mobile">Tags</th>
              <th className="column-comments column-hide-mobile" title="Comments">💬</th>
              <th className="column-date column-hide-mobile">Date</th>
              <th className="column-seo">SEO Details</th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && (
              <tr className="no-items">
                <td colSpan={8}>No posts found{status === "trash" ? " in Trash" : ""}.</td>
              </tr>
            )}
            {shown.map((p) => {
              const cc = commentCounts.filter((c) => c.slug === p.slug);
              const approved = cc.find((c) => c.status === "approved")?.n ?? 0;
              const pendingC = cc.find((c) => c.status === "pending")?.n ?? 0;
              return (
                <tr key={p.slug}>
                  <th className="check-column">
                    <input type="checkbox" name="post" value={p.slug} aria-label={`Select ${p.title}`} />
                  </th>
                  <td className="column-title">
                    <strong>
                      {p.status === "trash" ? (
                        <span>{p.title}</span>
                      ) : (
                        <Link className="row-title" href={`/admin/posts/${p.slug}`}>{p.title}</Link>
                      )}
                      {p.status !== "published" && status === "all" && <span className="post-state"> — {statusNames[p.status]}</span>}
                    </strong>
                    <div className="row-actions">
                      {p.status === "trash" ? (
                        <>
                          <span><RowAction slug={p.slug} action="untrash" label="Restore" back={back} /></span>
                          <span className="delete"><RowAction slug={p.slug} action="delete" label="Delete Permanently" back={back} confirm="Delete this post permanently? This can't be undone." /></span>
                        </>
                      ) : (
                        <>
                          <span><Link href={`/admin/posts/${p.slug}`}>Edit</Link></span>
                          <span><Link href={`/admin/posts/${p.slug}/revisions`}>Revisions</Link></span>
                          <span className="trash"><RowAction slug={p.slug} action="trash" label="Trash" back={back} /></span>
                          <span><a href={`/${p.slug}`} target="_blank">{p.status === "published" ? "View" : "Preview"}</a></span>
                        </>
                      )}
                    </div>
                  </td>
                  <td className="column-author column-hide-mobile">
                    {p.authorId ? <Link href={`/admin/posts?author=me`}>{userName[p.authorId] ?? "—"}</Link> : "Biotin Hair Products"}
                  </td>
                  <td className="column-categories column-hide-mobile">
                    <Link href={`/admin/posts?cat=${p.category}`}>{catName[p.category] ?? p.category}</Link>
                  </td>
                  <td className="column-tags column-hide-mobile">
                    {p.tags.length ? p.tags.map((t, i) => (
                      <span key={t}>
                        {i > 0 && ", "}
                        <Link href={`/admin/posts?tag=${encodeURIComponent(t)}`}>{t}</Link>
                      </span>
                    )) : "—"}
                  </td>
                  <td className="column-comments column-hide-mobile">
                    <Link href={`/admin/comments?p=${p.slug}`} className={`comment-count ${pendingC ? "pending" : ""}`} title={`${approved} approved, ${pendingC} pending`}>
                      {approved + pendingC}
                    </Link>
                  </td>
                  <td className="column-date column-hide-mobile">
                    {p.status === "published" ? "Published" : "Last Modified"}
                    <br />
                    {fmtDate(p.status === "published" ? p.publishedAt : p.updatedAt)}
                  </td>
                  <td className="column-seo">
                    <ScoreBadge score={p.seoScore} />
                    <div style={{ fontSize: 12, marginTop: 4 }}>
                      <strong>Keyword:</strong> {p.focusKeyword || <span style={{ color: "#b32d2e" }}>Not set</span>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </form>
    </div>
  );
}

function FilterSelect({ name, value, label, options }: { name: string; value: string; label: string; options: [string, string][] }) {
  return (
    <select name={name} defaultValue={value} form="posts-filter-get" aria-label={label}>
      <option value="">{label}</option>
      {options.map(([v, l]) => (
        <option key={v} value={v}>{l}</option>
      ))}
    </select>
  );
}
