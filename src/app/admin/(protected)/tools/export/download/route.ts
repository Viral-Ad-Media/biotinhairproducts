import { NextResponse, type NextRequest } from "next/server";
import { inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { requireCap } from "@/lib/auth";

const sections = ["posts", "pages", "categories", "comments", "products", "redirects", "media", "settings"] as const;
export type ExportSection = (typeof sections)[number];

/** Downloads the site's content as one JSON file. Tools → Import reads the same format. */
export async function GET(req: NextRequest) {
  if (!(await requireCap("manage_options")) || !db) return new NextResponse("Not allowed", { status: 403 });
  const want = new Set(req.nextUrl.searchParams.getAll("content").filter((s): s is ExportSection => (sections as readonly string[]).includes(s)));
  if (!want.size) sections.forEach((s) => want.add(s));
  const status = req.nextUrl.searchParams.get("status");
  const out: Record<string, unknown> = { format: "biotinhairproducts-export", version: 1, exportedAt: new Date().toISOString() };

  if (want.has("posts")) {
    out.posts = status && status !== "all"
      ? await db.select().from(schema.post).where(inArray(schema.post.status, [status as "published"]))
      : await db.select().from(schema.post);
  }
  if (want.has("pages")) out.pages = await db.select().from(schema.page);
  if (want.has("categories")) out.categories = await db.select().from(schema.category);
  if (want.has("comments")) out.comments = await db.select().from(schema.comment);
  if (want.has("products")) out.products = await db.select().from(schema.product);
  if (want.has("redirects")) out.redirects = await db.select({ source: schema.redirect.source, destination: schema.redirect.destination, type: schema.redirect.type }).from(schema.redirect);
  // Media records only (not the file bytes), so the export stays small.
  if (want.has("media")) out.media = await db.select({ url: schema.media.url, filename: schema.media.filename, mimeType: schema.media.mimeType, size: schema.media.size, width: schema.media.width, height: schema.media.height, alt: schema.media.alt, title: schema.media.title }).from(schema.media);
  if (want.has("settings")) out.settings = await db.select().from(schema.setting);

  const date = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(out, null, 2), {
    headers: { "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename="biotinhairproducts.${date}.json"` },
  });
}
