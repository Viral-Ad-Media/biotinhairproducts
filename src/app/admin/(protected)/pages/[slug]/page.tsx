import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { site } from "@/lib/site";
import { pageGuard } from "../../../_components/ui";
import { PageEditor } from "../page-editor";

export const metadata: Metadata = { title: "Edit Page" };

export default async function EditPage({ params, searchParams }: PageProps<"/admin/pages/[slug]">) {
  await pageGuard("edit_pages");
  const { slug } = await params;
  const sp = (await searchParams) as { message?: string };
  const [page] = await db!.select().from(schema.page).where(eq(schema.page.slug, slug)).limit(1);
  if (!page) notFound();
  return <PageEditor key={page.updatedAt.toISOString()} page={page} siteUrl={site.url} message={sp.message ? "Page saved." : undefined} />;
}
