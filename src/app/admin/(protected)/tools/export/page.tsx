import type { Metadata } from "next";
import { pageGuard } from "../../../_components/ui";

export const metadata: Metadata = { title: "Export" };

const options = [
  ["posts", "Posts (with SEO fields, tags and featured images)"],
  ["pages", "Pages"],
  ["categories", "Categories"],
  ["comments", "Comments"],
  ["products", "Affiliate products and their designs"],
  ["redirects", "Redirects"],
  ["media", "Media library details (file links, alt text)"],
  ["settings", "Settings, menus and widgets"],
] as const;

export default async function ExportPage() {
  await pageGuard("manage_options");
  return (
    <div className="wrap">
      <h1>Export</h1>
      <p>When you click the button below, your browser downloads a JSON file to save on your computer.</p>
      <p>It holds your content and settings. Use Tools → Import on this or another copy of the site to load it back. Uploaded file bytes aren&apos;t included; files stored on Vercel Blob or in <code>/uploads</code> keep working from their links.</p>
      <h2>Choose what to export</h2>
      <form action="/admin/tools/export/download" method="get">
        <fieldset>
          {options.map(([v, l]) => (
            <label key={v} style={{ display: "block", marginBottom: 6 }}>
              <input type="checkbox" name="content" value={v} defaultChecked /> {l}
            </label>
          ))}
        </fieldset>
        <p>
          <label>Post status{" "}
            <select name="status" defaultValue="all">
              <option value="all">All</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="pending">Pending</option>
            </select>
          </label>
        </p>
        <p className="submit"><button className="button button-primary">Download Export File</button></p>
      </form>
    </div>
  );
}
