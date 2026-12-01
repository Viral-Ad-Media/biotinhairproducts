import type { Metadata } from "next";
import Link from "next/link";
import { pageGuard } from "../../_components/ui";
import { listMedia } from "./actions";
import { MediaLibrary } from "./media-library";

export const metadata: Metadata = { title: "Media Library" };

export default async function MediaPage({ searchParams }: PageProps<"/admin/media">) {
  await pageGuard("upload_files");
  const sp = (await searchParams) as { s?: string; mode?: string };
  const items = await listMedia(sp.s ?? "");
  return (
    <div className="wrap">
      <h1 className="wp-heading-inline">Media Library</h1>
      <Link href="/admin/media/new" className="page-title-action">Add New Media File</Link>
      <hr className="wp-header-end" />
      <MediaLibrary items={items} initialMode={sp.mode === "list" ? "list" : "grid"} search={sp.s ?? ""} />
    </div>
  );
}
