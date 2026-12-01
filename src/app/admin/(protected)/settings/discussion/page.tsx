import type { Metadata } from "next";
import { getOptions } from "@/lib/options";
import { pageGuard } from "../../../_components/ui";
import { Check, Row, SettingsForm } from "../form";

export const metadata: Metadata = { title: "Discussion Settings" };

export default async function DiscussionSettings({ searchParams }: PageProps<"/admin/settings/discussion">) {
  await pageGuard("manage_options");
  const sp = (await searchParams) as { notice?: string; error?: string };
  const o = await getOptions();
  return (
    <SettingsForm title="Discussion Settings" back="/admin/settings/discussion" keys={["comments_open", "comment_require_name_email", "comment_moderation"]} sp={sp}>
      <Row label="Default post settings">
        <Check name="comments_open" checked={o.comments_open}>Allow people to submit comments on new posts</Check>
      </Row>
      <Row label="Other comment settings">
        <Check name="comment_require_name_email" checked={o.comment_require_name_email}>Comment author must fill out name and email</Check>
      </Row>
      <Row label="Before a comment appears">
        <Check name="comment_moderation" checked={o.comment_moderation}>Comment must be manually approved</Check>
        <p className="description">Comments with more than two links always go to spam. People can post at most 3 comments a minute.</p>
      </Row>
    </SettingsForm>
  );
}
