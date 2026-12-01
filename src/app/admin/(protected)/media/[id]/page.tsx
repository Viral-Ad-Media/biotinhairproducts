import type { Metadata } from "next";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { pageGuard } from "../../../_components/ui";
import { MediaEdit } from "./media-edit";

export const metadata: Metadata = { title: "Edit Media" };

export default async function EditMediaPage({ params }: PageProps<"/admin/media/[id]">) {
  await pageGuard("upload_files");
  const { id } = await params;
  const [m] = await db!.select().from(schema.media).where(eq(schema.media.id, Number(id) || 0)).limit(1);
  if (!m) notFound();
  return (
    <div className="wrap">
      <h1 className="wp-heading-inline">Edit Media</h1>
      <Link href="/admin/media/new" className="page-title-action">Add New Media File</Link>
      <hr className="wp-header-end" />
      <MediaEdit
        item={{ id: m.id, url: m.url, filename: m.filename, mimeType: m.mimeType, size: m.size, width: m.width, height: m.height, alt: m.alt, title: m.title, createdAt: m.createdAt.toISOString() }}
        bundled={m.data === null && m.url.startsWith("/uploads/")}
      />
    </div>
  );
}
