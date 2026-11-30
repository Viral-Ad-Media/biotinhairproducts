"use client";

import { useTransition } from "react";
import { bulkComments } from "./actions";

export function CommentRowAction({ id, action, label, back }: { id: number; action: string; label: string; back: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        const fd = new FormData();
        fd.set("action", action);
        fd.set("comment", String(id));
        fd.set("back", back);
        start(() => bulkComments(fd));
      }}
    >
      {label}
    </button>
  );
}
