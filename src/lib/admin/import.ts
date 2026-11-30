import { XMLParser } from "fast-xml-parser";
import TurndownService from "turndown";
import { slugify } from "@/lib/admin/slug";
import type { PostStatus } from "@/db/schema";

export type ImportedPost = {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  category: string;
  tags: string[];
  coverImage: string | null;
  status: PostStatus;
  focusKeyword: string | null;
  secondaryKeywords: string[];
  seoTitle: string | null;
  seoDescription: string | null;
  publishedAt: Date;
  updatedAt: Date;
};
export type ImportedPage = { slug: string; title: string; content: string; status: PostStatus; seoTitle: string | null; seoDescription: string | null; publishedAt: Date; updatedAt: Date };
export type ImportedComment = { postSlug: string; authorName: string; authorEmail: string; content: string; status: "pending" | "approved" | "spam" | "trash"; createdAt: Date };
export type ImportedMedia = { url: string; filename: string; mimeType: string; alt: string; title: string };
export type ImportBundle = {
  posts: ImportedPost[];
  pages: ImportedPage[];
  categories: { slug: string; name: string; description: string }[];
  comments: ImportedComment[];
  media: ImportedMedia[];
};

const arr = <T,>(v: unknown): T[] => (v == null ? [] : Array.isArray(v) ? (v as T[]) : [v as T]);
const text = (v: unknown): string => {
  if (v == null) return "";
  if (typeof v === "object") return text((v as Record<string, unknown>)["#text"]);
  return String(v);
};
const date = (v: unknown) => {
  const s = text(v).trim();
  if (!s || s.startsWith("0000")) return new Date();
  const d = new Date(s.includes("T") || s.endsWith("Z") ? s : s.replace(" ", "T") + "Z");
  return Number.isNaN(d.getTime()) ? new Date() : d;
};
const wpStatus = (s: string): PostStatus => (s === "publish" ? "published" : s === "pending" ? "pending" : s === "trash" ? "trash" : "draft");
const noVars = (s: string) => (s && !s.includes("%") ? s : null);

const turndown = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced", bulletListMarker: "-", emDelimiter: "*" });
turndown.remove(["script", "style", "iframe", "form"]);

/** WordPress post HTML (blocks or classic) to the Markdown the editor uses. */
export function htmlToMarkdown(html: string) {
  let h = html
    .replace(/<!--\s*\/?wp:[\s\S]*?-->/g, "")
    .replace(/\[caption[^\]]*\]([\s\S]*?)\[\/caption\]/g, "$1")
    .replace(/\[\/?(?:et_pb|vc_|fusion_)[^\]]*\]/g, "")
    .replace(/(https?:\/\/[^"'\s]+)?\/wp-content\/uploads\//g, "/uploads/");
  // Classic posts rely on wpautop: blank lines are paragraphs.
  if (!/<p[\s>]/i.test(h)) h = h.split(/\n\s*\n/).map((p) => (/^\s*<(h\d|ul|ol|table|blockquote|figure|div|pre)/i.test(p) ? p : `<p>${p.trim()}</p>`)).join("\n");
  return turndown
    .turndown(h)
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Parses a WordPress WXR export (Tools → Export → All content in WordPress). */
export function parseWxr(xml: string): ImportBundle {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    processEntities: true,
    htmlEntities: true,
    parseTagValue: false,
    isArray: (name) => ["item", "category", "wp:postmeta", "wp:comment", "wp:category", "wp:tag"].includes(name),
  });
  const doc = parser.parse(xml);
  const channel = doc?.rss?.channel;
  if (!channel) throw new Error("This doesn't look like a WordPress export file.");
  const items = arr<Record<string, unknown>>(channel.item);

  const categories = arr<Record<string, unknown>>(channel["wp:category"]).map((c) => ({
    slug: text(c["wp:category_nicename"]) || slugify(text(c["wp:cat_name"])),
    name: text(c["wp:cat_name"]),
    description: text(c["wp:category_description"]),
  })).filter((c) => c.slug && c.name);

  const meta = (it: Record<string, unknown>) =>
    Object.fromEntries(arr<Record<string, unknown>>(it["wp:postmeta"]).map((m) => [text(m["wp:meta_key"]), text(m["wp:meta_value"])]));

  const attachments = new Map<string, string>();
  const media: ImportedMedia[] = [];
  for (const it of items) {
    if (text(it["wp:post_type"]) !== "attachment") continue;
    const url = text(it["wp:attachment_url"]);
    if (!url) continue;
    const local = url.replace(/^https?:\/\/[^/]+\/wp-content\/uploads\//, "/uploads/");
    attachments.set(text(it["wp:post_id"]), local);
    const m = meta(it);
    media.push({
      url: local,
      filename: local.split("/").pop() ?? "file",
      mimeType: text(it["wp:post_mime_type"]) || "image/jpeg",
      alt: m._wp_attachment_image_alt ?? "",
      title: text(it.title),
    });
  }

  const posts: ImportedPost[] = [];
  const pages: ImportedPage[] = [];
  const comments: ImportedComment[] = [];
  for (const it of items) {
    const type = text(it["wp:post_type"]);
    if (type !== "post" && type !== "page") continue;
    const rawStatus = text(it["wp:status"]);
    if (rawStatus === "auto-draft" || rawStatus === "inherit") continue;
    const title = text(it.title).trim() || "(no title)";
    const slug = slugify(decodeURIComponent(text(it["wp:post_name"])) || title);
    if (!slug) continue;
    const m = meta(it);
    const content = htmlToMarkdown(text(it["content:encoded"]));
    const seoTitle = noVars(m.rank_math_title ?? m._yoast_wpseo_title ?? "");
    const seoDescription = noVars(m.rank_math_description ?? m._yoast_wpseo_metadesc ?? "");
    const publishedAt = date(it["wp:post_date_gmt"] ?? it["wp:post_date"]);
    const updatedAt = date(it["wp:post_modified_gmt"] ?? it["wp:post_date_gmt"]);
    if (type === "page") {
      pages.push({ slug, title, content, status: wpStatus(rawStatus), seoTitle, seoDescription, publishedAt, updatedAt });
      continue;
    }
    const cats = arr<Record<string, unknown> | string>(it.category);
    const cat = cats.find((c) => typeof c === "object" && c["@_domain"] === "category") as Record<string, unknown> | undefined;
    const tags = cats.filter((c) => typeof c === "object" && c["@_domain"] === "post_tag").map((c) => text(c));
    const kws = (m.rank_math_focus_keyword ?? m._yoast_wpseo_focuskw ?? "").split(",").map((k) => k.trim()).filter(Boolean);
    const excerpt = text(it["excerpt:encoded"]).replace(/<[^>]+>/g, "").trim();
    posts.push({
      slug,
      title,
      excerpt: excerpt || content.replace(/[#*_>\[\]()!`-]/g, "").replace(/\s+/g, " ").slice(0, 155).trim(),
      content,
      category: cat ? text(cat["@_nicename"]) || slugify(text(cat)) : "uncategorized",
      tags,
      coverImage: attachments.get(m._thumbnail_id ?? "") ?? null,
      status: wpStatus(rawStatus),
      focusKeyword: kws[0] ?? null,
      secondaryKeywords: kws.slice(1),
      seoTitle,
      seoDescription,
      publishedAt,
      updatedAt,
    });
    if (cat && !categories.some((c) => c.slug === (text(cat["@_nicename"]) || slugify(text(cat))))) {
      categories.push({ slug: text(cat["@_nicename"]) || slugify(text(cat)), name: text(cat), description: "" });
    }
    for (const c of arr<Record<string, unknown>>(it["wp:comment"])) {
      const ctype = text(c["wp:comment_type"]);
      if (ctype && ctype !== "comment") continue;
      const approved = text(c["wp:comment_approved"]);
      comments.push({
        postSlug: slug,
        authorName: text(c["wp:comment_author"]) || "Anonymous",
        authorEmail: text(c["wp:comment_author_email"]),
        content: text(c["wp:comment_content"]).replace(/<[^>]+>/g, ""),
        status: approved === "1" ? "approved" : approved === "spam" ? "spam" : approved === "trash" ? "trash" : "pending",
        createdAt: date(c["wp:comment_date_gmt"] ?? c["wp:comment_date"]),
      });
    }
  }
  if (!categories.some((c) => c.slug === "uncategorized") && posts.some((p) => p.category === "uncategorized")) {
    categories.push({ slug: "uncategorized", name: "Uncategorized", description: "" });
  }
  return { posts, pages, categories, comments, media };
}

/** Reads this site's own JSON export. Dates come back as Date objects. */
export function parseJsonExport(raw: string) {
  const data = JSON.parse(raw) as Record<string, unknown>;
  if (data.format !== "biotinhairproducts-export") throw new Error("This JSON file isn't an export from this site.");
  const revive = <T,>(rows: unknown, keys: string[]): T[] =>
    arr<Record<string, unknown>>(rows).map((r) => {
      const o = { ...r };
      for (const k of keys) if (typeof o[k] === "string") o[k] = new Date(o[k] as string);
      return o as T;
    });
  return {
    posts: revive<Record<string, unknown>>(data.posts, ["publishedAt", "updatedAt"]),
    pages: revive<Record<string, unknown>>(data.pages, ["publishedAt", "updatedAt"]),
    categories: arr<Record<string, unknown>>(data.categories),
    comments: revive<Record<string, unknown>>(data.comments, ["createdAt"]).map((c) => {
      const { id, ...rest } = c;
      void id;
      return rest;
    }),
    products: revive<Record<string, unknown>>(data.products, ["createdAt", "updatedAt"]),
    redirects: arr<Record<string, unknown>>(data.redirects),
    media: arr<Record<string, unknown>>(data.media),
    settings: arr<{ key: string; value: unknown }>(data.settings),
  };
}
