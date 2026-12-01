import type { Metadata } from "next";
import { roleLabels, roles } from "@/lib/roles";
import { Notice, pageGuard } from "../../../_components/ui";
import { createUser } from "../actions";

export const metadata: Metadata = { title: "Add New User" };

export default async function NewUser({ searchParams }: PageProps<"/admin/users/new">) {
  await pageGuard("edit_users");
  const sp = (await searchParams) as { error?: string };
  return (
    <div className="wrap">
      <h1>Add New User</h1>
      {sp.error && <Notice type="error">{sp.error}</Notice>}
      <p>Create a brand new user and add them to this site. Share the password with them; they can change it on their Profile.</p>
      <form action={createUser}>
        <table className="form-table" role="presentation">
          <tbody>
            <tr><th scope="row"><label htmlFor="email">Email (required)</label></th><td><input id="email" type="email" name="email" required className="regular-text" /></td></tr>
            <tr><th scope="row"><label htmlFor="name">Display name</label></th><td><input id="name" name="name" className="regular-text" /></td></tr>
            <tr>
              <th scope="row"><label htmlFor="password">Password (required)</label></th>
              <td><input id="password" type="text" name="password" required minLength={10} className="regular-text" autoComplete="new-password" /><p className="description">At least 10 characters.</p></td>
            </tr>
            <tr>
              <th scope="row"><label htmlFor="role">Role</label></th>
              <td>
                <select id="role" name="role" defaultValue="author">
                  {roles.map((r) => <option key={r} value={r}>{roleLabels[r]}</option>)}
                </select>
                <p className="description">Editors manage everyone&apos;s posts. Authors publish their own. Contributors write drafts for review. Subscribers can only see their profile.</p>
              </td>
            </tr>
          </tbody>
        </table>
        <p className="submit"><button className="button button-primary">Add New User</button></p>
      </form>
    </div>
  );
}
