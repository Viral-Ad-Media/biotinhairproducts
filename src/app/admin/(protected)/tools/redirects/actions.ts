"use server";

import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { requireCap } from "@/lib/auth";
import { clearRedirectCache } from "@/lib/redirects";

const go = (key: "notice" | "error", msg: string): never => redirect(`/admin/tools/redirects?${key}=${encodeURIComponent(msg)}`);

/** Sources are site paths like /old-post. Full URLs on this site are trimmed to their path. */
function normalizeSource(raw: string) {
  let s = raw.trim();
  try {
    if (/^https?:\/\//i.test(s)) s = new URL(s).pathname;
  } catch {}
  s = "/" + s.replace(/^\/+/, "");
  return s.length > 1 ? s.replace(/\/+$/, "") : s;
}

export async function saveRedirect(id: number | null, form: FormData) {
  if (!(await requireCap("manage_options")) || !db) return;
  const source = normalizeSource(String(form.get("source") ?? ""));
  const type = [301, 302, 307, 410].includes(Number(form.get("type"))) ? Number(form.get("type")) : 301;
  let destination = String(form.get("destination") ?? "").trim();
  if (source === "/" || source.startsWith("/admin") || source.startsWith("/api")) go("error", "That source path can't be redirected.");
  if (type !== 410) {
    if (!destination) go("error", "Add a destination URL.");
    if (!/^https?:\/\//i.test(destination)) destination = "/" + destination.replace(/^\/+/, "");
    if (destination === source) go("error", "A redirect can't point to itself.");
  } else destination = "";
  if (id) {
    await db.update(schema.redirect).set({ source, destination, type }).where(eq(schema.redirect.id, id));
  } else {
    const res = await db.insert(schema.redirect).values({ source, destination, type }).onConflictDoNothing().returning();
    if (!res.length) go("error", `A redirect for ${source} already exists.`);
  }
  clearRedirectCache();
  revalidatePath("/admin/tools/redirects");
  go("notice", `${id ? "Redirect updated" : "Redirect added"}. It goes live on the site within a minute.`);
}

export async function bulkRedirects(form: FormData) {
  if (!(await requireCap("manage_options")) || !db) return;
  const ids = form.getAll("rid").map(Number).filter(Boolean);
  const action = String(form.get("action") ?? "");
  if (!ids.length) go("error", "Select some redirects first.");
  if (action === "delete") await db.delete(schema.redirect).where(inArray(schema.redirect.id, ids));
  else if (action === "reset") await db.update(schema.redirect).set({ hits: 0, lastHitAt: null }).where(inArray(schema.redirect.id, ids));
  else go("error", "Choose an action.");
  clearRedirectCache();
  revalidatePath("/admin/tools/redirects");
  go("notice", action === "delete" ? `${ids.length} redirect${ids.length === 1 ? "" : "s"} deleted.` : "Hit counts reset.");
}
