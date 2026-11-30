import { and, desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { getOption } from "@/lib/options";

type Obj = "post" | "page";

export async function saveRevision(objectType: Obj, objectSlug: string, data: { title: string; content: string; excerpt?: string | null; meta?: unknown }, authorId: string) {
  if (!db) return;
  await db.insert(schema.revision).values({ objectType, objectSlug, kind: "revision", title: data.title, content: data.content, excerpt: data.excerpt ?? null, meta: data.meta ?? null, authorId });
  // A real save supersedes this author's autosave.
  await db.delete(schema.revision).where(and(eq(schema.revision.objectType, objectType), eq(schema.revision.objectSlug, objectSlug), eq(schema.revision.kind, "autosave"), eq(schema.revision.authorId, authorId)));
  const keep = await getOption("revisions_to_keep");
  const rows = await db
    .select({ id: schema.revision.id })
    .from(schema.revision)
    .where(and(eq(schema.revision.objectType, objectType), eq(schema.revision.objectSlug, objectSlug), eq(schema.revision.kind, "revision")))
    .orderBy(desc(schema.revision.createdAt));
  const old = rows.slice(Math.max(1, keep)).map((r) => r.id);
  if (old.length) await db.delete(schema.revision).where(inArray(schema.revision.id, old));
}

export async function saveAutosave(objectType: Obj, objectSlug: string, data: { title: string; content: string; excerpt?: string | null; meta?: unknown }, authorId: string) {
  if (!db) return;
  const where = and(eq(schema.revision.objectType, objectType), eq(schema.revision.objectSlug, objectSlug), eq(schema.revision.kind, "autosave"), eq(schema.revision.authorId, authorId));
  const [existing] = await db.select({ id: schema.revision.id }).from(schema.revision).where(where).limit(1);
  const values = { title: data.title, content: data.content, excerpt: data.excerpt ?? null, meta: data.meta ?? null, createdAt: new Date() };
  if (existing) await db.update(schema.revision).set(values).where(eq(schema.revision.id, existing.id));
  else await db.insert(schema.revision).values({ objectType, objectSlug, kind: "autosave", authorId, ...values });
}

export async function getRevisions(objectType: Obj, objectSlug: string) {
  if (!db) return [];
  return db
    .select()
    .from(schema.revision)
    .where(and(eq(schema.revision.objectType, objectType), eq(schema.revision.objectSlug, objectSlug)))
    .orderBy(desc(schema.revision.createdAt));
}

export async function renameRevisions(objectType: Obj, from: string, to: string) {
  if (!db || from === to) return;
  await db.update(schema.revision).set({ objectSlug: to }).where(and(eq(schema.revision.objectType, objectType), eq(schema.revision.objectSlug, from)));
}
