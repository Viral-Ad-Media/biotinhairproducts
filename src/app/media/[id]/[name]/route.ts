import { eq } from "drizzle-orm";
import { db, schema } from "@/db";

/** Serves files uploaded in /admin/media that are stored in the database. */
export async function GET(_req: Request, { params }: RouteContext<"/media/[id]/[name]">) {
  const { id } = await params;
  if (!db || !/^\d+$/.test(id)) return new Response("Not found", { status: 404 });
  const [m] = await db.select().from(schema.media).where(eq(schema.media.id, Number(id))).limit(1);
  if (!m?.data) return new Response("Not found", { status: 404 });
  const bytes = Buffer.from(m.data, "base64");
  return new Response(bytes, {
    headers: {
      "Content-Type": m.mimeType,
      "Content-Length": String(bytes.length),
      "Cache-Control": "public, max-age=300, stale-while-revalidate=86400",
      "X-Content-Type-Options": "nosniff",
      ...(m.mimeType === "image/svg+xml" ? { "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'" } : {}),
    },
  });
}
