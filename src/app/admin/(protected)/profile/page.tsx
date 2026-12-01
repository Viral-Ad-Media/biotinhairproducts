import type { Metadata } from "next";
import { Notice, pageGuard } from "../../_components/ui";
import { UserForm } from "../users/user-form";

export const metadata: Metadata = { title: "Profile" };

export default async function Profile({ searchParams }: PageProps<"/admin/profile">) {
  const session = await pageGuard("read");
  const sp = (await searchParams) as { notice?: string; error?: string };
  return (
    <div className="wrap">
      <h1>Profile</h1>
      {sp.notice && <Notice>{sp.notice}</Notice>}
      {sp.error && <Notice type="error">{sp.error}</Notice>}
      <UserForm user={session.user} role={session.user.role} self canSetRole={false} roleLocked />
    </div>
  );
}
