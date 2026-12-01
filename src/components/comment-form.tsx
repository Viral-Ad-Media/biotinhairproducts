"use client";

import { useActionState } from "react";
import { submitComment, type CommentState } from "@/lib/comment-actions";

const input = "mt-1 w-full rounded-lg border border-black/15 px-3 py-2 focus:border-brand-500 focus:outline-none";

export function CommentForm({ slug }: { slug: string }) {
  const [state, action, pending] = useActionState<CommentState, FormData>(submitComment.bind(null, slug), {});
  if (state.message) return <p className="mt-8 rounded-xl bg-brand-50 p-4 text-ink-soft">{state.message}</p>;
  return (
    <form action={action} className="mt-10 space-y-4 rounded-2xl border border-black/5 bg-white p-6 shadow-sm">
      <h2 className="font-serif text-2xl text-ink">Leave a reply</h2>
      <p className="text-sm text-muted">Your email address will not be published.</p>
      <label className="block text-sm font-medium">
        Comment
        <textarea name="comment" required rows={5} className={input} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          Name
          <input name="author" required className={input} autoComplete="name" />
        </label>
        <label className="block text-sm font-medium">
          Email
          <input name="email" type="email" required className={input} autoComplete="email" />
        </label>
      </div>
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      {state.error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{state.error}</p>}
      <button disabled={pending} className="rounded-full bg-brand-500 px-6 py-2.5 font-medium text-white hover:bg-brand-600 disabled:opacity-60">
        {pending ? "Posting…" : "Post Comment"}
      </button>
    </form>
  );
}
