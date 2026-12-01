"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ArticleBody } from "@/components/blog/article-body";
import type { AffiliateProduct } from "@/components/blog/affiliate-product-card";
import { analyzeSeo, countWords, plainText } from "@/lib/seo/analyze";
import { autosavePost, savePost, type PostFormState } from "../(protected)/posts/actions";
import { listProductsForPicker } from "../(protected)/products/actions";
import { Icon } from "./icons";
import { MediaModal } from "./media-modal";
import { RankMathPanel, type SeoFields } from "./rank-math-panel";

const noopSubscribe = () => () => {};
const readLocalDraft = () => {
  try {
    return localStorage.getItem("wp-new-post-draft");
  } catch {
    return null;
  }
};

export type EditorPost = {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  tags: string[];
  coverImage: string | null;
  coverImageAlt: string | null;
  status: string;
  focusKeyword: string | null;
  secondaryKeywords: string[];
  seoTitle: string | null;
  seoDescription: string | null;
  showToc: boolean;
  publishedAt: string; // ISO
  updatedAt: string;
};

type Props = {
  post: EditorPost | null;
  categories: { slug: string; name: string }[];
  allTags: string[];
  otherFocusKeywords: string[];
  products: Record<string, AffiliateProduct>;
  siteUrl: string;
  siteHost: string;
  minScore: number;
  canPublish: boolean;
  autosave: { title: string; content: string; createdAt: string } | null;
  autosaveInterval: number;
  revisionCount: number;
  initialMessage?: string;
};

const statusLabel: Record<string, string> = { draft: "Draft", pending: "Pending Review", published: "Published", trash: "Trash" };

/** Inserts text at the cursor of the Markdown textarea (like WordPress's quicktags). */
function useInserter(ref: React.RefObject<HTMLTextAreaElement | null>, setContent: (fn: (c: string) => string) => void) {
  return (before: string, after = "", placeholder = "") => {
    const ta = ref.current;
    if (!ta) {
      setContent((c) => `${c}\n\n${before}${placeholder}${after}`);
      return;
    }
    const { selectionStart: s, selectionEnd: e, value } = ta;
    const selected = value.slice(s, e) || placeholder;
    const next = value.slice(0, s) + before + selected + after + value.slice(e);
    setContent(() => next);
    requestAnimationFrame(() => {
      ta.focus();
      ta.selectionStart = s + before.length;
      ta.selectionEnd = s + before.length + selected.length;
    });
  };
}

export function PostEditor(props: Props) {
  const { post } = props;
  const [state, action, pending] = useActionState<PostFormState, FormData>(savePost.bind(null, post?.slug ?? null), props.initialMessage ? { message: props.initialMessage } : {});
  const [title, setTitle] = useState(post?.title ?? "");
  const [slug, setSlug] = useState(post?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!post);
  const [editingSlug, setEditingSlug] = useState(false);
  const [content, setContentState] = useState(post?.content ?? "");
  const [excerpt, setExcerpt] = useState(post?.excerpt ?? "");
  const [category, setCategory] = useState(post?.category ?? props.categories[0]?.slug ?? "");
  const [tags, setTags] = useState<string[]>(post?.tags ?? []);
  const [tagInput, setTagInput] = useState("");
  const [cover, setCover] = useState(post?.coverImage ?? "");
  const [coverAlt, setCoverAlt] = useState(post?.coverImageAlt ?? "");
  const [showToc, setShowToc] = useState(post?.showToc ?? true);
  const [publishedAt, setPublishedAt] = useState((post?.publishedAt ?? "").slice(0, 16));
  const [seo, setSeo] = useState<SeoFields>({
    title: post?.title ?? "",
    seoTitle: post?.seoTitle ?? "",
    seoDescription: post?.seoDescription ?? "",
    excerpt: post?.excerpt ?? "",
    slug: post?.slug ?? "",
    focusKeyword: post?.focusKeyword ?? "",
    secondaryKeywords: post?.secondaryKeywords ?? [],
  });
  const [mode, setMode] = useState<"text" | "visual">("text");
  const [modal, setModal] = useState<null | "media" | "featured" | "gallery" | "product" | "button" | "columns">(null);
  const [dirty, setDirty] = useState(false);
  const [autosavedAt, setAutosavedAt] = useState<number | null>(null);
  const [products, setProducts] = useState<{ id: number; name: string; imageUrl: string | null; price: string }[] | null>(null);
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const setContent = (fn: (c: string) => string) => {
    setContentState(fn);
    setDirty(true);
  };
  const insert = useInserter(textareaRef, setContent);
  const slugify = (s: string) => s.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
  const effectiveSlug = slugTouched ? slug : slugify(title);

  // Keep the SEO panel's copies of title/slug/excerpt in sync with the main fields.
  const seoFields: SeoFields = { ...seo, title, slug: effectiveSlug, excerpt };
  const setSeoFields = (patch: Partial<SeoFields>) => {
    if (patch.slug !== undefined) {
      setSlug(slugify(patch.slug));
      setSlugTouched(true);
    }
    setSeo((s) => ({ ...s, ...patch }));
    setDirty(true);
  };

  const result = useMemo(
    () =>
      analyzeSeo({
        ...seoFields,
        content,
        coverImage: cover,
        coverImageAlt: coverAlt,
        otherFocusKeywords: props.otherFocusKeywords,
        siteHost: props.siteHost,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [content, cover, coverAlt, title, effectiveSlug, excerpt, seo, props.otherFocusKeywords, props.siteHost],
  );

  // Autosave like WordPress: every N seconds while there are unsaved changes.
  useEffect(() => {
    if (!post || !dirty) return;
    const t = setTimeout(async () => {
      if (!formRef.current) return;
      const res = await autosavePost(post.slug, new FormData(formRef.current));
      if (res.ok) setAutosavedAt(Date.now());
    }, props.autosaveInterval * 1000);
    return () => clearTimeout(t);
  }, [post, dirty, content, title, excerpt, seo, props.autosaveInterval]);

  // New posts: keep a local draft in the browser until the first save.
  useEffect(() => {
    if (post || !dirty) return;
    try {
      localStorage.setItem("wp-new-post-draft", JSON.stringify({ title, content, excerpt }));
    } catch {}
  }, [post, dirty, title, content, excerpt]);
  // A draft left in this browser by an earlier, unsaved new post.
  const rawDraft = useSyncExternalStore(noopSubscribe, () => (post ? null : readLocalDraft()), () => null);
  const [draftUsed, setDraftUsed] = useState(false);
  const localDraft = useMemo(() => {
    if (draftUsed || !rawDraft) return null;
    try {
      const d = JSON.parse(rawDraft) as { title: string; content: string; excerpt: string } | null;
      return d?.content || d?.title ? d : null;
    } catch {
      return null;
    }
  }, [rawDraft, draftUsed]);

  // After a save, the form is clean again and the browser draft is no longer needed.
  const [seenState, setSeenState] = useState(state);
  if (state !== seenState) {
    setSeenState(state);
    if (state.message) setDirty(false);
  }
  useEffect(() => {
    if (!state.message) return;
    try {
      localStorage.removeItem("wp-new-post-draft");
    } catch {}
  }, [state]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  useEffect(() => {
    if (modal === "product" && !products) listProductsForPicker().then(setProducts);
  }, [modal, products]);

  const addTags = (raw: string) => {
    const next = raw.split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);
    if (next.length) setTags((t) => [...new Set([...t, ...next])]);
    setTagInput("");
    setDirty(true);
  };

  const words = countWords(plainText(content));
  const isPublished = post?.status === "published";
  const box = (id: string, heading: string, children: React.ReactNode) => (
    <div className={`postbox ${closed[id] ? "closed" : ""}`} id={id}>
      <div className="postbox-header">
        <h2 className="hndle">{heading}</h2>
        <button type="button" onClick={() => setClosed((c) => ({ ...c, [id]: !c[id] }))} aria-expanded={!closed[id]} aria-label={`Toggle panel: ${heading}`}>
          {closed[id] ? "▾" : "▴"}
        </button>
      </div>
      <div className="inside">{children}</div>
    </div>
  );

  return (
    <div className="wrap">
      <h1 className="wp-heading-inline">{post ? "Edit Post" : "Add New Post"}</h1>
      {post && (
        <Link href="/admin/posts/new" className="page-title-action">
          Add New Post
        </Link>
      )}
      <hr className="wp-header-end" />

      {state.error && (
        <div className="notice notice-error">
          <p>
            <strong>{state.error}</strong>
          </p>
          {state.failing && (
            <ul style={{ margin: "0 0 8px 18px", listStyle: "disc" }}>
              {state.failing.slice(0, 12).map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {state.message && !state.error && (
        <div className="notice notice-success">
          <p>
            {state.message} {post && post.status !== "trash" && <a href={`/${post.slug}`} target="_blank">View post</a>}
          </p>
        </div>
      )}
      {props.autosave && (
        <div className="notice notice-warning">
          <p>
            There is an autosave of this post that is more recent than the version below.{" "}
            <button
              type="button"
              className="button-link"
              onClick={() => {
                setTitle(props.autosave!.title);
                setContentState(props.autosave!.content);
                setDirty(true);
              }}
            >
              Restore the autosave
            </button>{" "}
            or <Link href={`/admin/posts/${post?.slug}/revisions`}>compare it in Revisions</Link>.
          </p>
        </div>
      )}
      {localDraft && !dirty && (
        <div className="notice notice-info">
          <p>
            You have an unsaved draft from earlier in this browser.{" "}
            <button
              type="button"
              className="button-link"
              onClick={() => {
                setTitle(localDraft.title);
                setContentState(localDraft.content);
                setExcerpt(localDraft.excerpt);
                setDraftUsed(true);
                setDirty(true);
              }}
            >
              Restore it
            </button>
          </p>
        </div>
      )}

      <form ref={formRef} action={action} id="post" onChange={() => setDirty(true)}>
        {/* Hidden mirrors of client state */}
        <input type="hidden" name="slug" value={effectiveSlug} />
        <input type="hidden" name="tags" value={tags.join(",")} />
        <input type="hidden" name="coverImage" value={cover} />
        <input type="hidden" name="coverImageAlt" value={coverAlt} />
        <input type="hidden" name="focusKeyword" value={seo.focusKeyword} />
        <input type="hidden" name="secondaryKeywords" value={seo.secondaryKeywords.join(",")} />
        <input type="hidden" name="seoTitle" value={seo.seoTitle} />
        <input type="hidden" name="seoDescription" value={seo.seoDescription} />
        <input type="hidden" name="content" value={content} />

        <div id="poststuff">
          <div id="post-body">
            <div id="post-body-content">
              <div id="titlediv">
                <input type="text" name="title" id="title" value={title} placeholder="Add title" onChange={(e) => setTitle(e.target.value)} autoComplete="off" />
                <div id="edit-slug-box">
                  <strong>Permalink:</strong>
                  {editingSlug ? (
                    <>
                      <span>{props.siteUrl}/</span>
                      <input type="text" value={effectiveSlug} onChange={(e) => (setSlug(slugify(e.target.value)), setSlugTouched(true))} />
                      <button type="button" className="button button-small" onClick={() => setEditingSlug(false)}>OK</button>
                    </>
                  ) : (
                    <>
                      <a href={`/${effectiveSlug}`} target="_blank">
                        {props.siteUrl}/<strong>{effectiveSlug || "…"}</strong>
                      </a>
                      <button type="button" className="button button-small" onClick={() => setEditingSlug(true)}>Edit</button>
                    </>
                  )}
                </div>
              </div>

              <div id="postdivrich" className="postarea">
                <div className="wp-editor-tools">
                  <div className="wp-media-buttons">
                    <button type="button" className="button" onClick={() => setModal("media")}>
                      <Icon name="media" className="" /> Add Media
                    </button>
                    <button type="button" className="button" onClick={() => setModal("gallery")}>Gallery</button>
                    <button type="button" className="button" onClick={() => setModal("product")}>
                      <Icon name="products" /> Affiliate Product
                    </button>
                    <button type="button" className="button" onClick={() => setModal("columns")}>Columns</button>
                    <button type="button" className="button" onClick={() => setModal("button")}>Button</button>
                  </div>
                  <div className="wp-editor-tabs">
                    <button type="button" className={`wp-switch-editor ${mode === "visual" ? "active" : ""}`} onClick={() => setMode("visual")}>Visual</button>
                    <button type="button" className={`wp-switch-editor ${mode === "text" ? "active" : ""}`} onClick={() => setMode("text")}>Text</button>
                  </div>
                </div>
                <div className="wp-editor-container">
                  {mode === "text" ? (
                    <>
                      <div className="quicktags-toolbar">
                        <button type="button" className="ed_button" style={{ fontWeight: 700 }} onClick={() => insert("**", "**", "bold text")}>b</button>
                        <button type="button" className="ed_button" style={{ fontStyle: "italic" }} onClick={() => insert("_", "_", "italic text")}>i</button>
                        <button type="button" className="ed_button" style={{ textDecoration: "underline" }} onClick={() => {
                          const url = prompt("URL (https://… or /a-post-on-this-site)");
                          if (url) insert("[", `](${url})`, "link text");
                        }}>link</button>
                        <button type="button" className="ed_button" onClick={() => insert("\n## ", "\n", "Heading")}>H2</button>
                        <button type="button" className="ed_button" onClick={() => insert("\n### ", "\n", "Subheading")}>H3</button>
                        <button type="button" className="ed_button" onClick={() => insert("\n> ", "\n", "Quote")}>b-quote</button>
                        <button type="button" className="ed_button" onClick={() => insert("\n- ", "\n", "List item")}>ul</button>
                        <button type="button" className="ed_button" onClick={() => insert("\n1. ", "\n", "List item")}>ol</button>
                        <button type="button" className="ed_button" onClick={() => insert("`", "`", "code")}>code</button>
                        <button type="button" className="ed_button" onClick={() => insert("\n| Column | Column |\n| --- | --- |\n| ", " | |\n", "Cell")}>table</button>
                        <button type="button" className="ed_button" onClick={() => {
                          const url = prompt("YouTube or Vimeo URL");
                          if (url) insert(`\n\n${url.trim()}\n\n`);
                        }}>embed</button>
                        <button type="button" className="ed_button" onClick={() => insert("\n\n---\n\n")}>more</button>
                      </div>
                      <textarea
                        ref={textareaRef}
                        className="wp-editor-area"
                        rows={22}
                        value={content}
                        onChange={(e) => setContent(() => e.target.value)}
                        aria-label="Post content (Markdown)"
                        placeholder="Write in Markdown. Use ## for section headings; the table of contents is built from them."
                      />
                    </>
                  ) : (
                    <div className="wp-editor-visual">
                      {/* Same renderer as the public post page */}
                      <ArticleBody content={content} products={props.products} />
                    </div>
                  )}
                </div>
                <div id="post-status-info">
                  <span>Word count: {words}</span>
                  <span>
                    {autosavedAt
                      ? `Draft autosaved at ${new Date(autosavedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.`
                      : post
                        ? `Last edited on ${new Date(post.updatedAt).toLocaleString()}`
                        : ""}
                  </span>
                </div>
              </div>

              <div style={{ marginTop: 20 }}>
                <RankMathPanel fields={seoFields} set={setSeoFields} result={result} siteUrl={props.siteUrl} minScore={props.minScore} />
              </div>

              {box(
                "postexcerpt",
                "Excerpt",
                <>
                  <textarea name="excerpt" rows={3} style={{ width: "100%" }} value={excerpt} onChange={(e) => setExcerpt(e.target.value)} />
                  <p className="description">Excerpts are optional hand-crafted summaries of your content, shown on the blog and used as the meta description when the SEO description is empty.</p>
                </>,
              )}
            </div>

            <div id="postbox-container-1">
              <div className="postbox" id="submitdiv">
                <div className="postbox-header">
                  <h2 className="hndle">Publish</h2>
                </div>
                <div className="inside">
                  <div id="minor-publishing">
                    <div id="minor-publishing-actions">
                      {!isPublished ? (
                        <button type="submit" name="intent" value="draft" className="button" disabled={pending}>Save Draft</button>
                      ) : (
                        <span />
                      )}
                      <button
                        type="button"
                        className="button"
                        onClick={() => {
                          setMode("visual");
                          document.getElementById("postdivrich")?.scrollIntoView({ behavior: "smooth" });
                        }}
                      >
                        Preview
                      </button>
                    </div>
                    <div className="misc-pub-section">
                      <Icon name="pin" /> Status: <strong>{statusLabel[post?.status ?? "draft"]}</strong>
                    </div>
                    <div className="misc-pub-section">
                      <Icon name="visibility" /> Visibility: <strong>Public</strong>
                    </div>
                    {post && (
                      <div className="misc-pub-section">
                        <Icon name="backup" /> Revisions: <strong>{props.revisionCount}</strong> <Link href={`/admin/posts/${post.slug}/revisions`}>Browse</Link>
                      </div>
                    )}
                    <div className="misc-pub-section">
                      <Icon name="calendar" /> {isPublished ? "Published on:" : "Publish"}{" "}
                      <input type="datetime-local" name="publishedAt" value={publishedAt} onChange={(e) => setPublishedAt(e.target.value)} style={{ fontSize: 12, minHeight: 26 }} />
                    </div>
                    <div className="misc-pub-section">
                      <Icon name="seo" /> SEO: <span className={`rank-math-score ${result.score >= 80 ? "good" : result.score >= 50 ? "ok" : "bad"}`}>{result.score} / 100</span>
                      {result.score < props.minScore && <span className="description">needs {props.minScore}</span>}
                    </div>
                  </div>
                  <div id="major-publishing-actions">
                    {post && post.status !== "trash" ? (
                      <button
                        type="submit"
                        formAction={async () => {
                          if (!confirm("Move this post to the Trash?")) return;
                          const { bulkPosts } = await import("../(protected)/posts/actions");
                          const fd = new FormData();
                          fd.set("action", "trash");
                          fd.set("post", post.slug);
                          await bulkPosts(fd);
                        }}
                        className="submitdelete"
                      >
                        Move to Trash
                      </button>
                    ) : (
                      <span />
                    )}
                    {props.canPublish ? (
                      <button type="submit" name="intent" value={isPublished ? "update" : "publish"} className="button button-primary button-large" disabled={pending}>
                        {pending ? "Saving…" : isPublished ? "Update" : "Publish"}
                      </button>
                    ) : (
                      <button type="submit" name="intent" value="pending" className="button button-primary button-large" disabled={pending}>
                        {pending ? "Saving…" : "Submit for Review"}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {box(
                "categorydiv",
                "Categories",
                <div className="categorydiv">
                  <div className="tabs-panel">
                    <ul>
                      {props.categories.map((c) => (
                        <li key={c.slug}>
                          <label>
                            <input type="radio" name="category" value={c.slug} checked={category === c.slug} onChange={() => setCategory(c.slug)} /> {c.name}
                          </label>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <p style={{ marginTop: 8 }}>
                    <Link href="/admin/categories">+ Add New Category</Link>
                  </p>
                </div>,
              )}

              {box(
                "tagsdiv-post_tag",
                "Tags",
                <>
                  <div style={{ display: "flex", gap: 4 }}>
                    <input
                      type="text"
                      list="all-tags"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addTags(tagInput);
                        }
                      }}
                      style={{ flex: 1, minWidth: 0 }}
                    />
                    <datalist id="all-tags">
                      {props.allTags.map((t) => (
                        <option key={t} value={t} />
                      ))}
                    </datalist>
                    <button type="button" className="button" onClick={() => addTags(tagInput)}>Add</button>
                  </div>
                  <p className="description">Separate tags with commas</p>
                  <ul className="tagchecklist" style={{ listStyle: "none", padding: 0 }}>
                    {tags.map((t) => (
                      <li key={t}>
                        <span>
                          <button type="button" className="ntdelbutton" onClick={() => (setTags((x) => x.filter((y) => y !== t)), setDirty(true))} aria-label={`Remove term: ${t}`}>
                            ⊗
                          </button>
                          {t}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>,
              )}

              {box(
                "postimagediv",
                "Featured image",
                cover ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={cover} alt={coverAlt} onClick={() => setModal("featured")} style={{ cursor: "pointer" }} />
                    <label style={{ display: "block", marginTop: 8 }}>
                      Alt text
                      <input type="text" value={coverAlt} onChange={(e) => (setCoverAlt(e.target.value), setDirty(true))} style={{ width: "100%" }} placeholder="Describe the image (include the focus keyword)" />
                    </label>
                    <p className="description">Click the image to edit or update</p>
                    <button type="button" className="button-link-delete" onClick={() => (setCover(""), setCoverAlt(""), setDirty(true))}>Remove featured image</button>
                  </>
                ) : (
                  <button type="button" className="button-link" onClick={() => setModal("featured")}>Set featured image</button>
                ),
              )}

              {box(
                "tocdiv",
                "Table of Contents",
                <>
                  <label>
                    <input type="checkbox" name="showToc" checked={showToc} onChange={(e) => (setShowToc(e.target.checked), setDirty(true))} /> Show a table of contents on this post
                  </label>
                  <p className="description">Built automatically from the H2 and H3 headings ({result.stats.words ? content.split("\n").filter((l) => /^#{2,3}\s/.test(l)).length : 0} found).</p>
                </>,
              )}
            </div>
          </div>
        </div>
      </form>

      {(modal === "media" || modal === "featured" || modal === "gallery") && (
        <MediaModal
          title={modal === "featured" ? "Featured image" : modal === "gallery" ? "Create gallery" : "Add Media"}
          button={modal === "featured" ? "Set featured image" : modal === "gallery" ? "Insert gallery" : "Insert into post"}
          multiple={modal === "gallery"}
          onClose={() => setModal(null)}
          onSelect={(items) => {
            if (modal === "featured") {
              setCover(items[0].url);
              setCoverAlt(items[0].alt || coverAlt);
            } else if (modal === "gallery") {
              insert(`\n\n[gallery columns="${Math.min(4, Math.max(2, items.length))}"]\n${items.map((i) => `![${i.alt}](${i.url})`).join("\n")}\n[/gallery]\n\n`);
            } else {
              for (const i of items) insert(i.mimeType.startsWith("image/") ? `\n\n![${i.alt || i.title}](${i.url})\n\n` : `[${i.title || i.filename}](${i.url})`);
            }
            setDirty(true);
            setModal(null);
          }}
        />
      )}

      {modal === "product" && (
        <SimpleDialog title="Insert affiliate product" onClose={() => setModal(null)}>
          {!products ? (
            <p>Loading…</p>
          ) : products.length === 0 ? (
            <p>
              No products yet. <Link href="/admin/products/new">Add your first affiliate product</Link>.
            </p>
          ) : (
            <ul className="attachments" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))" }}>
              {products.map((p) => (
                <li
                  key={p.id}
                  style={{ border: "1px solid #dcdcde", padding: 8, cursor: "pointer", listStyle: "none", background: "#fff" }}
                  onClick={() => {
                    insert(`\n\n[product id="${p.id}"]\n\n`);
                    setModal(null);
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.imageUrl && <img src={p.imageUrl} alt="" style={{ width: "100%", height: 100, objectFit: "contain" }} />}
                  <strong style={{ display: "block", marginTop: 6 }}>{p.name}</strong>
                  <span className="description">{p.price}</span>
                </li>
              ))}
            </ul>
          )}
          <p style={{ marginTop: 12 }}>
            <Link href="/admin/products/new" target="_blank">+ Add New Product</Link>
          </p>
        </SimpleDialog>
      )}

      {modal === "button" && (
        <SimpleDialog title="Insert button" onClose={() => setModal(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              insert(`\n\n[button url="${f.get("url")}" style="${f.get("style")}" align="${f.get("align")}"${f.get("newtab") ? ' newtab="1"' : ""}]${f.get("label")}[/button]\n\n`);
              setModal(null);
            }}
          >
            <table className="form-table">
              <tbody>
                <tr><th>Text</th><td><input name="label" required defaultValue="Check the price" className="regular-text" /></td></tr>
                <tr><th>Link URL</th><td><input name="url" type="text" required placeholder="https://… or /a-post" className="regular-text" /></td></tr>
                <tr><th>Style</th><td><select name="style"><option value="primary">Filled</option><option value="outline">Outline</option></select></td></tr>
                <tr><th>Alignment</th><td><select name="align" defaultValue="center"><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></td></tr>
                <tr><th>Open in new tab</th><td><input type="checkbox" name="newtab" defaultChecked /></td></tr>
              </tbody>
            </table>
            <p><button className="button button-primary">Insert button</button></p>
          </form>
        </SimpleDialog>
      )}

      {modal === "columns" && (
        <SimpleDialog title="Insert columns" onClose={() => setModal(null)}>
          <p>Pick a layout. Each column takes regular Markdown (text, images, lists).</p>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            {[2, 3, 4].map((n) => (
              <button
                key={n}
                type="button"
                className="button button-large"
                onClick={() => {
                  insert(`\n\n[columns]\n${Array.from({ length: n }, (_, i) => `[column]\nColumn ${i + 1} text\n[/column]`).join("\n")}\n[/columns]\n\n`);
                  setModal(null);
                }}
              >
                {n} columns
              </button>
            ))}
          </div>
        </SimpleDialog>
      )}
    </div>
  );
}

function SimpleDialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <>
      <div className="media-modal-backdrop" onClick={onClose} />
      <div className="media-modal" style={{ inset: "10% 15%" }} role="dialog" aria-label={title}>
        <div className="media-modal-header">
          <h1>{title}</h1>
          <button className="media-modal-close" onClick={onClose} aria-label="Close dialog">×</button>
        </div>
        <div style={{ padding: 16, overflow: "auto" }}>{children}</div>
      </div>
    </>
  );
}
