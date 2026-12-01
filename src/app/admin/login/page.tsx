import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { getAdminSession } from "@/lib/auth";
import { LoginForm } from "./login-form";
import { LoginShell } from "./shell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Log In", robots: { index: false } };

export default async function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  if (!db) {
    return (
      <LoginShell>
        <div id="login_error">The admin area needs a database. Set DATABASE_URL to your Neon connection string and redeploy.</div>
      </LoginShell>
    );
  }
  if (await getAdminSession()) redirect("/admin");
  const sp = (await searchParams) as { loggedout?: string; reset?: string };
  return (
    <LoginShell>
      {sp.loggedout && <p className="message">You are now logged out.</p>}
      {sp.reset && <p className="message">Your password has been reset. Log in with the new one.</p>}
      <LoginForm />
    </LoginShell>
  );
}
