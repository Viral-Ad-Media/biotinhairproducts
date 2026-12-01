import type { Metadata } from "next";
import Link from "next/link";
import { LoginShell } from "../login/shell";
import { ResetPasswordForm } from "./form";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Reset Password", robots: { index: false } };

export default async function ResetPassword({ searchParams }: PageProps<"/admin/reset-password">) {
  const sp = (await searchParams) as { token?: string; error?: string };
  return (
    <LoginShell nav={<Link href="/admin/login">Log in</Link>}>
      {sp.error || !sp.token ? (
        <div id="login_error">
          Your password reset link appears to be invalid or has expired. <Link href="/admin/lost-password">Request a new link</Link>.
        </div>
      ) : (
        <ResetPasswordForm token={sp.token} />
      )}
    </LoginShell>
  );
}
