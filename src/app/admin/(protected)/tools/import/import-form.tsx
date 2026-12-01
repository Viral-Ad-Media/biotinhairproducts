"use client";

import { useActionState } from "react";
import { runImport, type ImportState } from "./actions";

export function ImportForm() {
  const [state, action, pending] = useActionState<ImportState, FormData>(runImport, null);
  return (
    <form action={action} style={{ maxWidth: 820 }}>
      {state && (
        <div className={`notice notice-${state.ok ? "success" : "error"}`}>
          <p><strong>{state.message}</strong></p>
          {state.details && state.details.length > 0 && <ul style={{ margin: "0 0 8px 18px", listStyle: "disc" }}>{state.details.map((d) => <li key={d}>{d}</li>)}</ul>}
        </div>
      )}
      <p>
        <label htmlFor="import-file">Choose a file from your computer (up to 4 MB):</label>
        <br />
        <input id="import-file" type="file" name="file" accept=".xml,.json,application/xml,text/xml,application/json" required />
      </p>
      <p><label><input type="checkbox" name="as_draft" value="1" defaultChecked /> Import published posts as drafts, so they can pass the SEO check first</label></p>
      <p><label><input type="checkbox" name="overwrite" value="1" /> Replace posts, pages and products that already exist with the same slug or ID</label></p>
      <p className="submit"><button className="button button-primary" disabled={pending}>{pending ? "Importing…" : "Upload file and import"}</button></p>
    </form>
  );
}
