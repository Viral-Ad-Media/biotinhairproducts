"use client";

import { blobEnabled, registerBlobMedia, uploadMedia, type MediaItem } from "../(protected)/media/actions";

const DB_MAX = 4 * 1024 * 1024;

function imageSize(file: File): Promise<{ width: number; height: number } | null> {
  if (!file.type.startsWith("image/")) return Promise.resolve(null);
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

/** Uploads one file: small files through the app, big ones straight to Vercel Blob (when it's connected). */
export async function uploadFile(file: File, onProgress?: (pct: number) => void): Promise<{ error?: string; item?: MediaItem }> {
  const size = await imageSize(file);
  if (file.size > DB_MAX) {
    if (!(await blobEnabled())) return { error: `${file.name} is ${(file.size / 1048576).toFixed(1)} MB. Files over 4 MB need Vercel Blob storage (Vercel → Storage → Blob).` };
    const { upload } = await import("@vercel/blob/client");
    const name = file.name.replace(/[^a-zA-Z0-9._-]+/g, "-").toLowerCase();
    const blob = await upload(`uploads/${new Date().getFullYear()}/${name}`, file, {
      access: "public",
      handleUploadUrl: "/api/media/upload",
      multipart: file.size > 20 * 1024 * 1024,
      onUploadProgress: (e) => onProgress?.(e.percentage),
    });
    return registerBlobMedia({ url: blob.url, filename: name, mimeType: file.type, size: file.size, width: size?.width, height: size?.height });
  }
  const fd = new FormData();
  fd.set("file", file);
  if (size) {
    fd.set("width", String(size.width));
    fd.set("height", String(size.height));
  }
  onProgress?.(50);
  const res = await uploadMedia(fd);
  onProgress?.(100);
  return res;
}
