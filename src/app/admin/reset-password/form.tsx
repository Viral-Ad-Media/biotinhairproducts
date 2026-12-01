"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const pw = String(f.get("pass1"));
    if (pw !== String(f.get("pass2"))) return setError("The passwords do not match.");
    setPending(true);
    setError(null);
    const res = await authClient.resetPassword({ newPassword: pw, token });
    setPending(false);
    if (res.error) return setError(res.error.message ?? "That link has expired. Request a new one.");
    router.replace("/admin/login?reset=1");
  }

  return (
    <>
      <p className="message">Enter your new password below. Use at least 10 characters.</p>
      {error && <div id="login_error"><strong>Error:</strong> {error}</div>}
      <form onSubmit={onSubmit}>
        <p>
          <label htmlFor="pass1">New password</label>
          <input id="pass1" name="pass1" type="password" required minLength={10} autoComplete="new-password" />
        </p>
        <p>
          <label htmlFor="pass2">Confirm new password</label>
          <input id="pass2" name="pass2" type="password" required minLength={10} autoComplete="new-password" />
        </p>
        <p className="submit" style={{ padding: 0, margin: 0 }}>
          <button className="button button-primary button-large" disabled={pending}>{pending ? "Saving…" : "Save Password"}</button>
        </p>
        <div className="clear" />
      </form>
    </>
  );
}
