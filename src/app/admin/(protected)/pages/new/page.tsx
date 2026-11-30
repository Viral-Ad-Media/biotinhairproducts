import type { Metadata } from "next";
import { site } from "@/lib/site";
import { pageGuard } from "../../../_components/ui";
import { PageEditor } from "../page-editor";

export const metadata: Metadata = { title: "Add New Page" };

export default async function NewPage() {
  await pageGuard("edit_pages");
  return <PageEditor page={null} siteUrl={site.url} />;
}
