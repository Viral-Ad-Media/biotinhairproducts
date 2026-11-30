import type { Metadata } from "next";
import Link from "next/link";
import { desc } from "drizzle-orm";
import { db, schema } from "@/db";
import { Notice, fmtDateTime, pageGuard } from "../../../_components/ui";
import { SelectAll } from "../../../_components/select-all";
import { bulkRedirects, saveRedirect } from "./actions";

export const metadata: Metadata = { title: "Redirections" };

const types: Record<number, string> = { 301: "301 Moved Permanently", 302: "302 Found (temporary)", 307: "307 Temporary Redirect", 410: "410 Content Deleted" };

export default async function RedirectsPage({ searchParams }: PageProps<"/admin/tools/redirects">) {
  await pageGuard("manage_options");
  const sp = (await searchParams) as { notice?: string; error?: string; edit?: string; s?: string };
  const all = await db!.select().from(schema.redirect).orderBy(desc(schema.redirect.createdAt));
  const editing = all.find((r) => String(r.id) === sp.edit);
  const q = sp.s?.toLowerCase();
  const rows = q ? all.filter((r) => r.source.toLowerCase().includes(q) || r.destination.toLowerCase().includes(q)) : all;

  return (
    <div className="wrap">
      <h1 className="wp-heading-inline">Redirections</h1>
      <hr className="wp-header-end" />
      {sp.notice && <Notice>{sp.notice}</Notice>}
      {sp.error && <Notice type="error">{sp.error}</Notice>}
      <p className="description">Send visitors and search engines from an old URL to a new one. Changing a post&apos;s or category&apos;s slug adds a 301 here for you.</p>

      <div className="postbox" style={{ marginTop: 12 }}>
        <div className="postbox-header"><h2 className="hndle">{editing ? "Edit Redirect" : "Add New Redirect"}</h2></div>
        <div className="inside">
          <form action={saveRedirect.bind(null, editing?.id ?? null)} key={editing?.id ?? "new"} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12, alignItems: "end" }}>
            <label>Source URL<br /><input type="text" name="source" required placeholder="/old-post" defaultValue={editing?.source} style={{ width: "100%" }} /></label>
            <label>Destination URL<br /><input type="text" name="destination" placeholder="/new-post or https://…" defaultValue={editing?.destination} style={{ width: "100%" }} /></label>
            <label>Redirect type<br />
              <select name="type" defaultValue={editing?.type ?? 301} style={{ width: "100%" }}>
                {Object.entries(types).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <div>
              <button className="button button-primary">{editing ? "Update Redirect" : "Add Redirect"}</button>{" "}
              {editing && <Link href="/admin/tools/redirects">Cancel</Link>}
            </div>
          </form>
        </div>
      </div>

      <form className="search-box" action="/admin/tools/redirects">
        <input type="search" name="s" defaultValue={sp.s} aria-label="Search redirects" />
        <button className="button">Search</button>
      </form>
      <form action={bulkRedirects} id="redirects-form">
        <div className="tablenav top">
          <div className="actions">
            <select name="action" defaultValue="" aria-label="Bulk actions">
              <option value="">Bulk actions</option>
              <option value="delete">Delete</option>
              <option value="reset">Reset hits</option>
            </select>
            <button className="button">Apply</button>
          </div>
          <div className="tablenav-pages">{rows.length} items</div>
        </div>
        <table className="wp-list-table widefat fixed striped">
          <thead>
            <tr>
              <td className="check-column"><SelectAll form="redirects-form" name="rid" /></td>
              <th className="column-title">Source</th>
              <th>Destination</th>
              <th style={{ width: 80 }}>Type</th>
              <th className="column-hide-mobile" style={{ width: 70 }}>Hits</th>
              <th className="column-hide-mobile">Last hit</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && <tr className="no-items"><td colSpan={6}>No redirects yet.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id}>
                <th className="check-column"><input type="checkbox" name="rid" value={r.id} aria-label={`Select ${r.source}`} /></th>
                <td className="column-title">
                  <strong><Link className="row-title" href={`/admin/tools/redirects?edit=${r.id}`}>{r.source}</Link></strong>
                  <div className="row-actions">
                    <span><Link href={`/admin/tools/redirects?edit=${r.id}`}>Edit</Link></span>
                    <span><a href={r.source} target="_blank">Test</a></span>
                  </div>
                </td>
                <td style={{ wordBreak: "break-all" }}>{r.type === 410 ? <span className="description">Gone</span> : r.destination}</td>
                <td>{r.type}</td>
                <td className="column-hide-mobile">{r.hits}</td>
                <td className="column-hide-mobile">{r.lastHitAt ? fmtDateTime(r.lastHitAt) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </form>
    </div>
  );
}
