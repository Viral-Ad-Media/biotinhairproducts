"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    const password = String(f.get("password"));
    const res =
      mode === "signin"
        ? await authClient.signIn.email({ email, password, rememberMe: f.get("rememberme") === "1" })
        : await authClient.signUp.email({ email, password, name: String(f.get("name") || email.split("@")[0]) });
    setPending(false);
    if (res.error) return setError(mode === "signin" && res.error.status === 401 ? "The email or password you entered is incorrect." : res.error.message ?? "Something went wrong.");
    router.replace("/admin");
    router.refresh();
  }

  return (
    <>
      {mode === "signup" && <p className="message">Only the emails in ADMIN_EMAILS can register here. Everyone else is added from Users → Add New.</p>}
      {error && <div id="login_error"><strong>Error:</strong> {error}</div>}
      <form onSubmit={onSubmit} name="loginform">
        {mode === "signup" && (
          <p>
            <label htmlFor="user_name">Name</label>
            <input id="user_name" name="name" type="text" autoComplete="name" />
          </p>
        )}
        <p>
          <label htmlFor="user_login">Email Address</label>
          <input id="user_login" name="email" type="email" required autoComplete="email" />
        </p>
        <p>
          <label htmlFor="user_pass">Password</label>
          <input id="user_pass" name="password" type="password" required minLength={mode === "signup" ? 10 : undefined} autoComplete={mode === "signin" ? "current-password" : "new-password"} />
        </p>
        {mode === "signin" && (
          <p className="forgetmenot">
            <label><input name="rememberme" type="checkbox" value="1" defaultChecked /> Remember Me</label>
          </p>
        )}
        <p className="submit" style={{ padding: 0, margin: 0 }}>
          <button className="button button-primary button-large" disabled={pending}>
            {pending ? "Please wait…" : mode === "signin" ? "Log In" : "Register"}
          </button>
        </p>
        <div className="clear" />
      </form>
      <p id="nav">
        <button type="button" onClick={() => (setMode(mode === "signin" ? "signup" : "signin"), setError(null))} style={{ background: "none", border: 0, padding: 0, color: "#50575e", cursor: "pointer", font: "inherit" }}>
          {mode === "signin" ? "Register" : "Log in"}
        </button>
        {" | "}
        <Link href="/admin/lost-password">Lost your password?</Link>
      </p>
    </>
  );
}
