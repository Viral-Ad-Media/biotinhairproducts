"use client";

import { useActionState, useState } from "react";
import { ArticleBody } from "@/components/blog/article-body";
import { MediaModal } from "../../_components/media-modal";
import { savePage, type PageFormState } from "./actions";

type P = { slug: string; title: string; content: string; status: string; seoTitle: string | null; seoDescription: string | null };

export function PageEditor({ page, siteUrl, message }: { page: P | null; siteUrl: string; message?: string }) {
  const [state, action, pending] = useActionState<PageFormState, FormData>(savePage.bind(null, page?.slug ?? null), message ? { message } : {});
  const [content, setContent] = useState(page?.content ?? "");
  const [mode, setMode] = useState<"text" | "visual">("text");
  const [media, setMedia] = useState(false);
  return (
    <div className="wrap">
      <h1>{page ? "Edit Page" : "Add New Page"}</h1>
      {state.error && <div className="notice notice-error"><p>{state.error}</p></div>}
      {state.message && <div className="notice notice-success"><p>{state.message} {page && <a href={`/${page.slug}`} target="_blank">View page</a>}</p></div>}
      <form action={action}>
        <input type="hidden" name="content" value={content} />
        <div id="poststuff">
          <div id="post-body">
            <div id="post-body-content">
              <div id="titlediv">
                <input type="text" id="title" name="title" defaultValue={page?.title} placeholder="Add title" />
                <div id="edit-slug-box">
                  <strong>Permalink:</strong> {siteUrl}/ <input type="text" name="slug" defaultValue={page?.slug} placeholder="from the title" />
                </div>
              </div>
              <div id="postdivrich">
                <div className="wp-editor-tools">
                  <div className="wp-media-buttons">
                    <button type="button" className="button" onClick={() => setMedia(true)}>Add Media</button>
                  </div>
                  <div className="wp-editor-tabs">
                    <button type="button" className={`wp-switch-editor ${mode === "visual" ? "active" : ""}`} onClick={() => setMode("visual")}>Visual</button>
                    <button type="button" className={`wp-switch-editor ${mode === "text" ? "active" : ""}`} onClick={() => setMode("text")}>Text</button>
                  </div>
                </div>
                <div className="wp-editor-container">
                  {mode === "text" ? (
                    <textarea className="wp-editor-area" value={content} onChange={(e) => setContent(e.target.value)} aria-label="Page content (Markdown)" />
                  ) : (
                    <div className="wp-editor-visual"><ArticleBody content={content} /></div>
                  )}
                </div>
              </div>
              <div className="postbox" style={{ marginTop: 20 }}>
                <div className="postbox-header"><h2 className="hndle">Rank Math SEO</h2></div>
                <div className="inside">
                  <div className="rm-field"><label>SEO Title</label><input type="text" name="seoTitle" defaultValue={page?.seoTitle ?? ""} /></div>
                  <div className="rm-field"><label>Meta Description</label><textarea name="seoDescription" rows={3} defaultValue={page?.seoDescription ?? ""} /></div>
                </div>
              </div>
            </div>
            <div>
              <div className="postbox" id="submitdiv">
                <div className="postbox-header"><h2 className="hndle">Publish</h2></div>
                <div className="inside">
                  <div id="minor-publishing">
                    <div id="minor-publishing-actions">
                      <button className="button" name="intent" value="draft" disabled={pending}>Save Draft</button>
                    </div>
                    <div className="misc-pub-section">Status: <strong>{page?.status === "published" ? "Published" : "Draft"}</strong></div>
                  </div>
                  <div id="major-publishing-actions">
                    <span />
                    <button className="button button-primary button-large" name="intent" value="publish" disabled={pending}>
                      {page?.status === "published" ? "Update" : "Publish"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </form>
      {media && (
        <MediaModal
          onClose={() => setMedia(false)}
          onSelect={(items) => {
            setContent((c) => `${c}\n\n${items.map((i) => `![${i.alt}](${i.url})`).join("\n\n")}\n`);
            setMedia(false);
          }}
        />
      )}
    </div>
  );
}
