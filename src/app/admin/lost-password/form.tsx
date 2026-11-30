"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function LostPasswordForm() {
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const email = String(new FormData(e.currentTarget).get("email"));
    const res = await authClient.requestPasswordReset({ email, redirectTo: "/admin/reset-password" });
    setPending(false);
    if (res.error) setError(res.error.message ?? "The email couldn't be sent. Try again later.");
    else setSent(true);
  }

  if (sent) return <p className="message">Check your email for the confirmation link, then visit the login page. The link works for one hour.</p>;
  return (
    <>
      <p className="message">Please enter your email address. You will receive an email message with a link to create a new password.</p>
      {error && <div id="login_error"><strong>Error:</strong> {error}</div>}
      <form onSubmit={onSubmit}>
        <p>
          <label htmlFor="user_login">Email Address</label>
          <input id="user_login" name="email" type="email" required autoComplete="email" />
        </p>
        <p className="submit" style={{ padding: 0, margin: 0 }}>
          <button className="button button-primary button-large" disabled={pending}>{pending ? "Sending…" : "Get New Password"}</button>
        </p>
        <div className="clear" />
      </form>
    </>
  );
}
