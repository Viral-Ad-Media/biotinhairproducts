import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { db, schema } from "@/db";
import { can } from "@/lib/roles";
import { PostEditor } from "../../../_components/post-editor";
import { pageGuard } from "../../../_components/ui";
import { editorProps } from "../editor-props";

export const metadata: Metadata = { title: "Edit Post" };

const messages: Record<string, string> = { published: "Post published.", saved: "Post saved.", restored: "Post restored to the selected revision." };

export default async function EditPostPage({ params, searchParams }: PageProps<"/admin/posts/[slug]">) {
  const session = await pageGuard("edit_posts");
  const { slug } = await params;
  const { message } = (await searchParams) as { message?: string };
  const [post] = await db!.select().from(schema.post).where(eq(schema.post.slug, decodeURIComponent(slug))).limit(1);
  if (!post) notFound();
  if (!can(session.user.role, "edit_others_posts") && post.authorId !== session.user.id) redirect("/admin/posts");
  return <PostEditor key={post.updatedAt.toISOString()} {...await editorProps(session, post)} initialMessage={message ? messages[message] : undefined} />;
}
