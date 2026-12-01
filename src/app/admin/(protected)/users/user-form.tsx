import { roleLabels, roles, type Role } from "@/lib/roles";
import { updateUser } from "./actions";

/** The "Edit User" / "Profile" form. */
export function UserForm({ user, role, self, canSetRole, roleLocked }: { user: { id: string; name: string; email: string }; role: Role; self: boolean; canSetRole: boolean; roleLocked: boolean }) {
  return (
    <form action={updateUser.bind(null, user.id)}>
      {!self && <input type="hidden" name="_from_users" value="1" />}
      <h2>Name</h2>
      <table className="form-table" role="presentation">
        <tbody>
          <tr><th scope="row">Username</th><td><input className="regular-text" value={user.email.split("@")[0]} disabled readOnly /> <span className="description">Usernames cannot be changed.</span></td></tr>
          {canSetRole && !self ? (
            <tr>
              <th scope="row"><label htmlFor="role">Role</label></th>
              <td>
                <select id="role" name="role" defaultValue={role} disabled={roleLocked}>
                  {roles.map((r) => <option key={r} value={r}>{roleLabels[r]}</option>)}
                </select>
                {roleLocked && <p className="description">This account is listed in ADMIN_EMAILS, so it is always an Administrator.</p>}
              </td>
            </tr>
          ) : (
            <tr><th scope="row">Role</th><td>{roleLabels[role]}</td></tr>
          )}
          <tr><th scope="row"><label htmlFor="name">Display name</label></th><td><input id="name" name="name" className="regular-text" defaultValue={user.name} required /></td></tr>
        </tbody>
      </table>
      <h2>Contact Info</h2>
      <table className="form-table" role="presentation">
        <tbody>
          <tr><th scope="row">Email</th><td><input className="regular-text" value={user.email} disabled readOnly /></td></tr>
        </tbody>
      </table>
      <h2>Account Management</h2>
      <table className="form-table" role="presentation">
        <tbody>
          {self && (
            <tr><th scope="row"><label htmlFor="cur">Current Password</label></th><td><input id="cur" type="password" name="current_password" className="regular-text" autoComplete="current-password" /><p className="description">Only needed to set a new password.</p></td></tr>
          )}
          <tr><th scope="row"><label htmlFor="pw">New Password</label></th><td><input id="pw" type="password" name="new_password" minLength={10} className="regular-text" autoComplete="new-password" /><p className="description">Leave blank to keep the current password. At least 10 characters.{self && " Other devices will be signed out."}</p></td></tr>
          <tr><th scope="row"><label htmlFor="pw2">Repeat New Password</label></th><td><input id="pw2" type="password" name="confirm_password" className="regular-text" autoComplete="new-password" /></td></tr>
        </tbody>
      </table>
      <p className="submit"><button className="button button-primary">{self ? "Update Profile" : "Update User"}</button></p>
    </form>
  );
}
