"use server";

import { inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { requireCap } from "@/lib/auth";

const statusFor: Record<string, "approved" | "pending" | "spam" | "trash"> = { approve: "approved", unapprove: "pending", spam: "spam", unspam: "pending", trash: "trash", untrash: "pending" };

export async function bulkComments(form: FormData) {
  if (!(await requireCap("moderate_comments")) || !db) return;
  const action = String(form.get("action"));
  const ids = form.getAll("comment").map(Number).filter(Boolean);
  if (ids.length) {
    if (action === "delete") await db.delete(schema.comment).where(inArray(schema.comment.id, ids));
    else if (statusFor[action]) await db.update(schema.comment).set({ status: statusFor[action] }).where(inArray(schema.comment.id, ids));
  }
  revalidatePath("/", "layout");
  redirect(`/admin/comments${String(form.get("back") ?? "")}`);
}
