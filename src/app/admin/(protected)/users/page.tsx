import type { Metadata } from "next";
import Link from "next/link";
import { desc, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { isAdminEmail } from "@/lib/auth";
import { isRole, roleLabels, roles, type Role } from "@/lib/roles";
import { Notice, pageGuard } from "../../_components/ui";
import { SelectAll } from "../../_components/select-all";
import { bulkUsers } from "./actions";

export const metadata: Metadata = { title: "Users" };

export default async function UsersPage({ searchParams }: PageProps<"/admin/users">) {
  const session = await pageGuard("list_users");
  const sp = (await searchParams) as { role?: string; s?: string; notice?: string; error?: string };
  const [users, postCounts] = await Promise.all([
    db!.select().from(schema.user).orderBy(desc(schema.user.createdAt)),
    db!.select({ a: schema.post.authorId, n: sql<number>`count(*)::int` }).from(schema.post).where(sql`status <> 'trash'`).groupBy(schema.post.authorId),
  ]);
  const posts = Object.fromEntries(postCounts.map((r) => [r.a, r.n]));
  const roleOf = (u: (typeof users)[number]): Role => (isAdminEmail(u.email) ? "admin" : isRole(u.role) ? u.role : "subscriber");
  const counts = Object.fromEntries(roles.map((r) => [r, users.filter((u) => roleOf(u) === r).length]));
  const q = sp.s?.toLowerCase().trim();
  const shown = users.filter((u) => (!sp.role || roleOf(u) === sp.role) && (!q || u.email.toLowerCase().includes(q) || u.name.toLowerCase().includes(q)));

  return (
    <div className="wrap">
      <h1 className="wp-heading-inline">Users</h1>
      <Link href="/admin/users/new" className="page-title-action">Add New User</Link>
      <hr className="wp-header-end" />
      {sp.notice && <Notice>{sp.notice}</Notice>}
      {sp.error && <Notice type="error">{sp.error}</Notice>}
      <ul className="subsubsub">
        <li><Link href="/admin/users" className={!sp.role ? "current" : ""}>All <span className="count">({users.length})</span></Link></li>
        {roles.filter((r) => counts[r]).map((r) => (
          <li key={r}>
            {" | "}<Link href={`/admin/users?role=${r}`} className={sp.role === r ? "current" : ""}>{roleLabels[r]} <span className="count">({counts[r]})</span></Link>
          </li>
        ))}
      </ul>
      <form className="search-box" action="/admin/users">
        <input type="search" name="s" defaultValue={sp.s} aria-label="Search Users" />
        <button className="button">Search Users</button>
      </form>
      <form action={bulkUsers} id="users-form">
        <div className="tablenav top">
          <div className="actions">
            <select name="action" defaultValue="" aria-label="Bulk actions">
              <option value="">Bulk actions</option>
              <option value="delete">Delete</option>
            </select>
            <select name="new_role" defaultValue="" aria-label="Change role to">
              <option value="">Change role to…</option>
              {roles.map((r) => <option key={r} value={r}>{roleLabels[r]}</option>)}
            </select>
            <button className="button">Apply</button>
          </div>
          <div className="tablenav-pages">{shown.length} items</div>
        </div>
        <table className="wp-list-table widefat fixed striped users">
          <thead>
            <tr>
              <td className="check-column"><SelectAll form="users-form" name="users" /></td>
              <th className="column-title">Username</th>
              <th className="column-hide-mobile">Name</th>
              <th>Email</th>
              <th>Role</th>
              <th className="column-hide-mobile" style={{ width: 70 }}>Posts</th>
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && <tr className="no-items"><td colSpan={6}>No users found.</td></tr>}
            {shown.map((u) => {
              const me = u.id === session.user.id;
              return (
                <tr key={u.id}>
                  <th className="check-column">{!me && <input type="checkbox" name="users" value={u.id} aria-label={`Select ${u.email}`} />}</th>
                  <td className="column-title">
                    <strong><Link className="row-title" href={me ? "/admin/profile" : `/admin/users/${u.id}`}>{u.email.split("@")[0]}</Link></strong>
                    {me && <span className="post-state"> — You</span>}
                    <div className="row-actions"><span><Link href={me ? "/admin/profile" : `/admin/users/${u.id}`}>Edit</Link></span></div>
                  </td>
                  <td className="column-hide-mobile">{u.name}</td>
                  <td><a href={`mailto:${u.email}`}>{u.email}</a></td>
                  <td>{roleLabels[roleOf(u)]}{isAdminEmail(u.email) && <span className="description" title="Listed in ADMIN_EMAILS"> (owner)</span>}</td>
                  <td className="column-hide-mobile">{posts[u.id] ?? 0}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </form>
    </div>
  );
}
