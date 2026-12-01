import type { Metadata } from "next";
import Link from "next/link";
import { emailConfigured } from "@/lib/email";
import { LoginShell } from "../login/shell";
import { LostPasswordForm } from "./form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Lost Password", robots: { index: false } };

export default function LostPassword() {
  return (
    <LoginShell nav={<Link href="/admin/login">Log in</Link>}>
      {emailConfigured() ? (
        <LostPasswordForm />
      ) : (
        <div id="login_error">
          Password reset emails aren&apos;t set up yet. The site owner needs to add RESEND_API_KEY and EMAIL_FROM on Vercel. Until then, an Administrator can set a new password for you under Users.
        </div>
      )}
    </LoginShell>
  );
}
