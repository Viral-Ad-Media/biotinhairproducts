import { Notice } from "../../_components/ui";
import { saveOptions } from "./actions";

/** The WordPress settings screen frame: heading, notices, a form-table and "Save Changes". */
export function SettingsForm({ title, back, keys, sp, children }: { title: string; back: string; keys: string[]; sp: { notice?: string; error?: string }; children: React.ReactNode }) {
  return (
    <div className="wrap">
      <h1>{title}</h1>
      {sp.notice && <Notice>{sp.notice}</Notice>}
      {sp.error && <Notice type="error">{sp.error}</Notice>}
      <form action={saveOptions}>
        <input type="hidden" name="_back" value={back} />
        <input type="hidden" name="_keys" value={keys.join(",")} />
        <table className="form-table" role="presentation">
          <tbody>{children}</tbody>
        </table>
        <p className="submit">
          <button className="button button-primary">Save Changes</button>
        </p>
      </form>
    </div>
  );
}

export function Row({ label, htmlFor, children }: { label: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <tr>
      <th scope="row">{htmlFor ? <label htmlFor={htmlFor}>{label}</label> : label}</th>
      <td>{children}</td>
    </tr>
  );
}

export function Check({ name, checked, children }: { name: string; checked: boolean; children: React.ReactNode }) {
  return (
    <label style={{ display: "block", marginBottom: 6 }}>
      <input type="checkbox" name={name} value="1" defaultChecked={checked} /> {children}
    </label>
  );
}
