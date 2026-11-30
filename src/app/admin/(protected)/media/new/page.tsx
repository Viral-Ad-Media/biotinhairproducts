import type { Metadata } from "next";
import { pageGuard } from "../../../_components/ui";
import { blobEnabled } from "../actions";
import { Uploader } from "./uploader-page";

export const metadata: Metadata = { title: "Upload New Media" };

export default async function NewMediaPage() {
  await pageGuard("upload_files");
  const blob = await blobEnabled();
  return (
    <div className="wrap">
      <h1>Upload New Media</h1>
      <Uploader />
      <p className="description" style={{ marginTop: 12 }}>
        Maximum upload file size: {blob ? "500 MB (Vercel Blob storage is connected)." : "4 MB. Connect Vercel Blob storage (Vercel → Storage → Blob) to upload larger files."}
      </p>
    </div>
  );
}
