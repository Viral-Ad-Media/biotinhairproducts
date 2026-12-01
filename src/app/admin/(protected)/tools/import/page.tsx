import type { Metadata } from "next";
import { pageGuard } from "../../../_components/ui";
import { ImportForm } from "./import-form";

export const metadata: Metadata = { title: "Import" };

export default async function ImportPage() {
  await pageGuard("manage_options");
  return (
    <div className="wrap">
      <h1>Import</h1>
      <p>Bring in posts, pages, categories, tags, comments and media links from another site.</p>
      <table className="wp-list-table widefat striped" style={{ tableLayout: "auto", maxWidth: 820, margin: "12px 0 20px" }}>
        <tbody>
          <tr>
            <td><strong>WordPress</strong></td>
            <td>Upload the .xml file from WordPress&apos;s Tools → Export. Posts are turned into Markdown, and Rank Math or Yoast focus keywords, titles and descriptions come along.</td>
          </tr>
          <tr>
            <td><strong>This site (JSON)</strong></td>
            <td>Upload a file from Tools → Export to restore or copy content, products, redirects and settings.</td>
          </tr>
        </tbody>
      </table>
      <ImportForm />
    </div>
  );
}
