import type { Metadata } from "next";
import { getOptions } from "@/lib/options";
import { pageGuard } from "../../../_components/ui";
import { Row, SettingsForm } from "../../settings/form";

export const metadata: Metadata = { title: "Titles & Meta ‹ Rank Math" };

export default async function SeoSettings({ searchParams }: PageProps<"/admin/seo/settings">) {
  await pageGuard("manage_options");
  const sp = (await searchParams) as { notice?: string; error?: string };
  const o = await getOptions();
  return (
    <SettingsForm title="Rank Math: Titles & Meta" back="/admin/seo/settings" keys={["seo_min_score", "seo_title_template"]} sp={sp}>
      <Row label="Minimum score to publish" htmlFor="min">
        <input id="min" type="number" name="seo_min_score" min={0} max={100} className="small-text" defaultValue={o.seo_min_score} /> / 100
        <p className="description">Posts scoring below this can be saved as drafts but not published. 80 is Rank Math&apos;s green zone.</p>
      </Row>
      <Row label="Single post title" htmlFor="tpl">
        <input id="tpl" name="seo_title_template" className="regular-text" defaultValue={o.seo_title_template} />
        <p className="description">
          Used when a post has no custom SEO title. Variables: <code>%title%</code>, <code>%sitename%</code>, <code>%category%</code>.
        </p>
      </Row>
    </SettingsForm>
  );
}
