"use server";

import { desc, eq, ilike, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { requireCap } from "@/lib/auth";

export type MediaItem = { id: number; url: string; filename: string; mimeType: string; size: number | null; width: number | null; height: number | null; alt: string; title: string; createdAt: string };

const DB_MAX = 4 * 1024 * 1024; // what fits through a Vercel function; bigger files go to Vercel Blob
const ALLOWED = /^(image\/(jpeg|png|gif|webp|avif|svg\+xml)|video\/(mp4|webm)|application\/pdf)$/;

const toItem = (m: typeof schema.media.$inferSelect): MediaItem => ({
  id: m.id, url: m.url, filename: m.filename, mimeType: m.mimeType, size: m.size, width: m.width, height: m.height, alt: m.alt, title: m.title, createdAt: m.createdAt.toISOString(),
});

export async function listMedia(search = ""): Promise<MediaItem[]> {
  if (!(await requireCap("edit_posts")) || !db) return [];
  const q = search.trim();
  const rows = await db
    .select()
    .from(schema.media)
    .where(q ? or(ilike(schema.media.filename, `%${q}%`), ilike(schema.media.alt, `%${q}%`), ilike(schema.media.title, `%${q}%`)) : undefined)
    .orderBy(desc(schema.media.createdAt), desc(schema.media.id))
    .limit(500);
  return rows.map(toItem);
}

export const blobEnabled = async () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

/** Upload through the app (≤ 4 MB), stored in the database and served from /media/<id>/<name>. */
export async function uploadMedia(form: FormData): Promise<{ error?: string; item?: MediaItem }> {
  if (!(await requireCap("upload_files")) || !db) return { error: "Sorry, you are not allowed to upload files." };
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Pick a file." };
  if (!ALLOWED.test(file.type)) return { error: `${file.name}: this file type isn't allowed (images, MP4/WebM video or PDF).` };
  if (file.size > DB_MAX) return { error: `${file.name} is larger than 4 MB. Connect Vercel Blob storage to upload bigger files.` };
  const buf = Buffer.from(await file.arrayBuffer());
  const width = Number(form.get("width")) || null;
  const height = Number(form.get("height")) || null;
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, "-").toLowerCase();
  const [row] = await db
    .insert(schema.media)
    .values({ url: `pending:${crypto.randomUUID()}`, filename: safeName, mimeType: file.type, size: file.size, width, height, data: buf.toString("base64"), title: safeName.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ") })
    .returning();
  const [item] = await db.update(schema.media).set({ url: `/media/${row.id}/${safeName}` }).where(eq(schema.media.id, row.id)).returning();
  revalidatePath("/admin/media");
  return { item: toItem(item) };
}

/** After a direct-to-Blob upload, record the file in the library. */
export async function registerBlobMedia(data: { url: string; filename: string; mimeType: string; size: number; width?: number | null; height?: number | null }) {
  if (!(await requireCap("upload_files")) || !db) return { error: "Not allowed." };
  if (!/^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//.test(data.url)) return { error: "Unexpected upload URL." };
  const [item] = await db
    .insert(schema.media)
    .values({ url: data.url, filename: data.filename, mimeType: data.mimeType, size: data.size, width: data.width ?? null, height: data.height ?? null, title: data.filename.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ") })
    .returning();
  revalidatePath("/admin/media");
  return { item: toItem(item) };
}

export async function updateMedia(id: number, data: { alt?: string; title?: string }) {
  if (!(await requireCap("upload_files")) || !db) return { error: "Not allowed." };
  await db.update(schema.media).set({ ...(data.alt !== undefined ? { alt: data.alt.trim() } : {}), ...(data.title !== undefined ? { title: data.title.trim() } : {}) }).where(eq(schema.media.id, id));
  revalidatePath("/admin/media");
  return { ok: true };
}

export async function deleteMedia(id: number) {
  if (!(await requireCap("upload_files")) || !db) return { error: "Not allowed." };
  const [m] = await db.select().from(schema.media).where(eq(schema.media.id, id)).limit(1);
  if (!m) return { ok: true };
  if (m.url.includes(".blob.vercel-storage.com/") && process.env.BLOB_READ_WRITE_TOKEN) {
    const { del } = await import("@vercel/blob");
    await del(m.url).catch(() => {});
  }
  // Files bundled in public/uploads can't be deleted at runtime; they're just removed from the library.
  await db.delete(schema.media).where(eq(schema.media.id, id));
  revalidatePath("/admin/media");
  return { ok: true };
}

/** Saves an image edited in the browser (crop / rotate / flip / scale). Replaces DB-stored files, otherwise saves a copy. */
export async function saveEditedImage(id: number, form: FormData): Promise<{ error?: string; item?: MediaItem }> {
  if (!(await requireCap("upload_files")) || !db) return { error: "Not allowed." };
  const [m] = await db.select().from(schema.media).where(eq(schema.media.id, id)).limit(1);
  const file = form.get("file");
  if (!m || !(file instanceof File)) return { error: "Missing image." };
  if (file.size > DB_MAX) return { error: "The edited image is larger than 4 MB. Try scaling it down." };
  const width = Number(form.get("width")) || null;
  const height = Number(form.get("height")) || null;
  const data = Buffer.from(await file.arrayBuffer()).toString("base64");
  if (m.data !== null) {
    await db.update(schema.media).set({ data, size: file.size, width, height, mimeType: file.type }).where(eq(schema.media.id, id));
    revalidatePath("/admin/media");
    const [u] = await db.select().from(schema.media).where(eq(schema.media.id, id));
    return { item: toItem(u) };
  }
  const base = m.filename.replace(/\.[^.]+$/, "");
  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const name = `${base}-edited.${ext}`;
  const [row] = await db
    .insert(schema.media)
    .values({ url: `pending:${crypto.randomUUID()}`, filename: name, mimeType: file.type, size: file.size, width, height, data, alt: m.alt, title: `${m.title || base} (edited)` })
    .returning();
  const [item] = await db.update(schema.media).set({ url: `/media/${row.id}/${name}` }).where(eq(schema.media.id, row.id)).returning();
  revalidatePath("/admin/media");
  return { item: toItem(item) };
}
