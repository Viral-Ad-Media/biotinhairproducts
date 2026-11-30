"use client";

import { useActionState } from "react";
import { savePost, type PostFormState } from "./posts/actions";

export function QuickDraft() {
  const [state, action, pending] = useActionState<PostFormState, FormData>(savePost.bind(null, null), {});
  return (
    <form action={action}>
      <input type="hidden" name="intent" value="draft" />
      <label style={{ display: "block", marginBottom: 8 }}>
        Title
        <input type="text" name="title" style={{ width: "100%" }} required />
      </label>
      <label style={{ display: "block", marginBottom: 8 }}>
        Content
        <textarea name="content" rows={4} style={{ width: "100%" }} placeholder="What's on your mind?" />
      </label>
      {state.error && <p style={{ color: "#b32d2e" }}>{state.error}</p>}
      <button className="button button-primary" disabled={pending}>Save Draft</button>
    </form>
  );
}
