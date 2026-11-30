import type { Metadata } from "next";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { db, schema } from "@/db";
import { isAdminEmail } from "@/lib/auth";
import { isRole } from "@/lib/roles";
import { Notice, pageGuard } from "../../../_components/ui";
import { signOutEverywhere } from "../actions";
import { UserForm } from "../user-form";

export const metadata: Metadata = { title: "Edit User" };

export default async function EditUser({ params, searchParams }: PageProps<"/admin/users/[id]">) {
  const session = await pageGuard("edit_users");
  const { id } = await params;
  if (id === session.user.id) redirect("/admin/profile");
  const sp = (await searchParams) as { notice?: string; error?: string };
  const [user] = await db!.select().from(schema.user).where(eq(schema.user.id, id));
  if (!user) notFound();
  const locked = isAdminEmail(user.email);
  return (
    <div className="wrap">
      <h1 className="wp-heading-inline">Edit User {user.email.split("@")[0]}</h1>
      <Link href="/admin/users/new" className="page-title-action">Add New User</Link>
      <hr className="wp-header-end" />
      {sp.notice && <Notice>{sp.notice}</Notice>}
      {sp.error && <Notice type="error">{sp.error}</Notice>}
      <p><Link href="/admin/users">← Back to Users</Link></p>
      <UserForm user={user} role={locked ? "admin" : isRole(user.role) ? user.role : "subscriber"} self={false} canSetRole roleLocked={locked} />
      <h2>Sessions</h2>
      <form action={signOutEverywhere.bind(null, user.id)}>
        <button className="button">Log Out Everywhere Else</button>
        <p className="description">Signs this user out of every browser they&apos;re signed in to.</p>
      </form>
    </div>
  );
}
