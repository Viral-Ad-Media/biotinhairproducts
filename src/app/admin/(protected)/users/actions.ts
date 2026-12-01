"use server";

import { eq, inArray, and, ne } from "drizzle-orm";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { auth, getUserSession, requireCap } from "@/lib/auth";
import { isRole } from "@/lib/roles";

const back = (path: string, key: "notice" | "error", msg: string): never => redirect(`${path}${path.includes("?") ? "&" : "?"}${key}=${encodeURIComponent(msg)}`);
const errMsg = (e: unknown) => (e && typeof e === "object" && "message" in e ? String((e as { message: unknown }).message) : "Something went wrong.");

export async function createUser(form: FormData) {
  if (!(await requireCap("edit_users"))) return;
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const name = String(form.get("name") ?? "").trim() || email.split("@")[0];
  const password = String(form.get("password") ?? "");
  const role = String(form.get("role") ?? "subscriber");
  if (!email || !isRole(role)) back("/admin/users/new", "error", "An email and a role are required.");
  if (password.length < 10) back("/admin/users/new", "error", "The password needs at least 10 characters.");
  try {
    await auth.api.createUser({ body: { email, password, name, role: role as "admin" }, headers: await headers() });
  } catch (e) {
    back("/admin/users/new", "error", errMsg(e));
  }
  revalidatePath("/admin/users");
  back("/admin/users", "notice", `New user ${email} created.`);
}

/** Change roles, like the "Change role to…" bulk control on Users. */
export async function bulkUsers(form: FormData) {
  const session = await requireCap("edit_users");
  if (!session || !db) return;
  const ids = form.getAll("users").map(String).filter((id) => id !== session.user.id);
  const action = String(form.get("action") ?? "");
  const newRole = String(form.get("new_role") ?? "");
  if (!ids.length) back("/admin/users", "error", form.getAll("users").length ? "You can't change your own role or delete yourself here." : "Select some users first.");
  if (action === "delete") {
    // Their posts are kept and shown as written by the site.
    await db.update(schema.post).set({ authorId: null }).where(inArray(schema.post.authorId, ids));
    await db.delete(schema.user).where(inArray(schema.user.id, ids));
    revalidatePath("/admin/users");
    back("/admin/users", "notice", `${ids.length} user${ids.length === 1 ? "" : "s"} deleted. Their posts were kept.`);
  }
  if (isRole(newRole)) {
    await db.update(schema.user).set({ role: newRole }).where(inArray(schema.user.id, ids));
    revalidatePath("/admin/users");
    back("/admin/users", "notice", "Changed roles.");
  }
  back("/admin/users", "error", "Choose an action.");
}

export async function updateUser(userId: string, form: FormData) {
  const session = await getUserSession();
  if (!session || !db) return;
  const self = session.user.id === userId;
  const isAdmin = session.user.role === "admin";
  if (!self && !isAdmin) return;
  const path = self && !form.get("_from_users") ? "/admin/profile" : `/admin/users/${userId}`;
  const name = String(form.get("name") ?? "").trim();
  if (!name) back(path, "error", "A display name is required.");
  await db.update(schema.user).set({ name, updatedAt: new Date() }).where(eq(schema.user.id, userId));

  const role = String(form.get("role") ?? "");
  if (isAdmin && !self && isRole(role)) await db.update(schema.user).set({ role }).where(eq(schema.user.id, userId));

  const pw = String(form.get("new_password") ?? "");
  if (pw) {
    if (pw.length < 10) back(path, "error", "The new password needs at least 10 characters.");
    if (pw !== String(form.get("confirm_password") ?? "")) back(path, "error", "The passwords don't match.");
    try {
      if (self) {
        await auth.api.changePassword({ body: { currentPassword: String(form.get("current_password") ?? ""), newPassword: pw, revokeOtherSessions: true }, headers: await headers() });
      } else {
        await auth.api.setUserPassword({ body: { userId, newPassword: pw }, headers: await headers() });
      }
    } catch (e) {
      back(path, "error", self ? "Your current password is wrong." : errMsg(e));
    }
  }
  revalidatePath("/admin", "layout");
  back(path, "notice", self ? "Profile updated." : "User updated.");
}

/** Signs the user out everywhere (used after a role change or a lost laptop). */
export async function signOutEverywhere(userId: string) {
  const session = await requireCap("edit_users");
  if (!session || !db) return;
  await db.delete(schema.session).where(and(eq(schema.session.userId, userId), ne(schema.session.userId, session.user.id)));
  back(`/admin/users/${userId}`, "notice", "Signed out of every device.");
}

