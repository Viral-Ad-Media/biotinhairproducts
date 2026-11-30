import type { Metadata } from "next";
import { PostEditor } from "../../../_components/post-editor";
import { pageGuard } from "../../../_components/ui";
import { editorProps } from "../editor-props";

export const metadata: Metadata = { title: "Add New Post" };

export default async function NewPostPage() {
  const session = await pageGuard("edit_posts");
  return <PostEditor {...await editorProps(session, null)} />;
}
