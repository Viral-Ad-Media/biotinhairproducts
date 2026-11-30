import type { Metadata } from "next";
import { getOptions } from "@/lib/options";
import { site } from "@/lib/site";
import { pageGuard } from "../../_components/ui";
import { Row, SettingsForm } from "./form";

export const metadata: Metadata = { title: "General Settings" };

export default async function GeneralSettings({ searchParams }: PageProps<"/admin/settings">) {
  await pageGuard("manage_options");
  const sp = (await searchParams) as { notice?: string; error?: string };
  const o = await getOptions();
  return (
    <SettingsForm title="General Settings" back="/admin/settings" keys={["blogname", "blogdescription", "admin_email", "date_format"]} sp={sp}>
      <Row label="Site Title" htmlFor="blogname">
        <input id="blogname" name="blogname" className="regular-text" defaultValue={o.blogname} />
      </Row>
      <Row label="Tagline" htmlFor="blogdescription">
        <input id="blogdescription" name="blogdescription" className="regular-text" defaultValue={o.blogdescription} />
        <p className="description">In a few words, explain what this site is about. Used in the home page title and meta description.</p>
      </Row>
      <Row label="Site Address (URL)">
        <input className="regular-text" value={site.url} disabled readOnly />
        <p className="description">Set with the NEXT_PUBLIC_SITE_URL environment variable on Vercel.</p>
      </Row>
      <Row label="Administration Email Address" htmlFor="admin_email">
        <input id="admin_email" type="email" name="admin_email" className="regular-text" defaultValue={o.admin_email} />
        <p className="description">This address is used for admin purposes, like new comment notices.</p>
      </Row>
      <Row label="Date Format">
        {[
          ["F j, Y", "November 30, 2026"],
          ["Y-m-d", "2026-11-30"],
          ["m/d/Y", "11/30/2026"],
          ["d/m/Y", "30/11/2026"],
        ].map(([v, ex]) => (
          <label key={v} style={{ display: "block", marginBottom: 6 }}>
            <input type="radio" name="date_format" value={v} defaultChecked={o.date_format === v} /> {ex} <code>{v}</code>
          </label>
        ))}
      </Row>
    </SettingsForm>
  );
}
