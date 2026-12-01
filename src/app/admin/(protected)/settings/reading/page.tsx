import type { Metadata } from "next";
import { getOptions } from "@/lib/options";
import { pageGuard } from "../../../_components/ui";
import { Row, SettingsForm } from "../form";

export const metadata: Metadata = { title: "Reading Settings" };

export default async function ReadingSettings({ searchParams }: PageProps<"/admin/settings/reading">) {
  await pageGuard("manage_options");
  const sp = (await searchParams) as { notice?: string; error?: string };
  const o = await getOptions();
  return (
    <SettingsForm title="Reading Settings" back="/admin/settings/reading" keys={["posts_per_page", "autosave_interval", "revisions_to_keep"]} sp={sp}>
      <Row label="Blog pages show at most" htmlFor="ppp">
        <input id="ppp" type="number" name="posts_per_page" min={1} max={100} className="small-text" defaultValue={o.posts_per_page} /> posts
      </Row>
      <Row label="Autosave every" htmlFor="autosave">
        <input id="autosave" type="number" name="autosave_interval" min={15} max={3600} className="small-text" defaultValue={o.autosave_interval} /> seconds
        <p className="description">How often the post editor saves a backup while you write.</p>
      </Row>
      <Row label="Revisions to keep" htmlFor="revs">
        <input id="revs" type="number" name="revisions_to_keep" min={1} max={200} className="small-text" defaultValue={o.revisions_to_keep} /> per post
      </Row>
      <Row label="Search engine visibility">
        <p className="description" style={{ margin: 0 }}>Every published post is in the sitemap and open to search engines. The admin area is always marked noindex.</p>
      </Row>
    </SettingsForm>
  );
}
