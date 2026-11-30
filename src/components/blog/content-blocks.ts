import type { AffiliateProduct } from "./affiliate-product-card";

/**
 * Splits post content into Markdown chunks and WordPress-style shortcode blocks.
 * Every shortcode sits on its own line(s); anything else stays Markdown.
 *
 *   [product id="12"]
 *   ```product { ...AffiliateProduct JSON... } ```
 *   [gallery columns="3"] ...markdown image lines... [/gallery]
 *   [columns] [column] markdown [/column] ... [/columns]
 *   [button url="https://..." style="primary|outline" align="left|center|right" newtab="1"]Label[/button]
 *   https://www.youtube.com/watch?v=ID   (bare YouTube or Vimeo URL on its own line)
 */
export type ContentBlock =
  | { type: "markdown"; text: string }
  | { type: "product"; id: string }
  | { type: "product-inline"; product: AffiliateProduct }
  | { type: "gallery"; columns: number; images: { src: string; alt: string }[] }
  | { type: "columns"; columns: string[] }
  | { type: "button"; url: string; label: string; style: "primary" | "outline"; align: "left" | "center" | "right"; newTab: boolean }
  | { type: "embed"; provider: "youtube" | "vimeo"; id: string; url: string };

export function parseAttrs(s: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of s.matchAll(/([\w-]+)\s*=\s*(?:"([^"]*)"|“([^”]*)”|'([^']*)'|(\S+))/g)) {
    out[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? m[5] ?? "";
  }
  return out;
}

/** Only http(s), mailto and site-relative links are allowed in buttons and product cards. */
export function safeUrl(url: string | undefined | null): string | null {
  if (!url) return null;
  const u = url.trim();
  if (u.startsWith("/") && !u.startsWith("//")) return u;
  try {
    const parsed = new URL(u);
    return ["http:", "https:", "mailto:"].includes(parsed.protocol) ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export function videoEmbed(line: string): { provider: "youtube" | "vimeo"; id: string } | null {
  const url = line.trim();
  if (!/^https?:\/\/\S+$/.test(url)) return null;
  const yt =
    url.match(/^https?:\/\/(?:www\.|m\.)?youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)([\w-]{11})/) ??
    url.match(/^https?:\/\/youtu\.be\/([\w-]{11})/);
  if (yt) return { provider: "youtube", id: yt[1] };
  const vimeo = url.match(/^https?:\/\/(?:www\.|player\.)?vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeo) return { provider: "vimeo", id: vimeo[1] };
  return null;
}

function parseImages(lines: string[]) {
  const images: { src: string; alt: string }[] = [];
  for (const m of lines.join("\n").matchAll(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) {
    const src = safeUrl(m[2]);
    if (src) images.push({ src, alt: m[1] });
  }
  return images;
}

function clampColumns(n: number, min: number, max: number, fallback: number) {
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
}

export function parseContent(content: string): ContentBlock[] {
  const lines = content.replace(/\r\n?/g, "\n").split("\n");
  const blocks: ContentBlock[] = [];
  let md: string[] = [];
  let fence: string | null = null; // inside a regular fenced code block

  const flush = () => {
    const text = md.join("\n");
    if (text.trim()) blocks.push({ type: "markdown", text });
    md = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const t = line.trim();

    if (fence) {
      md.push(line);
      if (t.startsWith(fence)) fence = null;
      continue;
    }

    // ```product JSON block
    const fenceOpen = t.match(/^(`{3,}|~{3,})\s*([\w-]*)/);
    if (fenceOpen) {
      if (fenceOpen[2] === "product" || fenceOpen[2] === "affiliate-product") {
        const body: string[] = [];
        let j = i + 1;
        while (j < lines.length && !lines[j].trim().startsWith(fenceOpen[1])) body.push(lines[j++]);
        try {
          const product = JSON.parse(body.join("\n")) as AffiliateProduct;
          flush();
          blocks.push({ type: "product-inline", product });
        } catch {
          md.push(line, ...body, lines[j] ?? "");
        }
        i = j;
        continue;
      }
      fence = fenceOpen[1];
      md.push(line);
      continue;
    }

    let m: RegExpMatchArray | null;

    if ((m = t.match(/^\[product\b([^\]]*)\]$/i))) {
      const { id } = parseAttrs(m[1]);
      if (id) {
        flush();
        blocks.push({ type: "product", id });
        continue;
      }
    }

    if ((m = t.match(/^\[button\b([^\]]*)\]([\s\S]*?)\[\/button\]$/i))) {
      const a = parseAttrs(m[1]);
      const url = safeUrl(a.url ?? a.href);
      if (url) {
        flush();
        blocks.push({
          type: "button",
          url,
          label: m[2].trim() || "Learn more",
          style: a.style === "outline" ? "outline" : "primary",
          align: a.align === "center" || a.align === "right" ? a.align : "left",
          newTab: ["1", "true", "yes"].includes((a.newtab ?? "").toLowerCase()),
        });
        continue;
      }
    }

    if ((m = t.match(/^\[gallery\b([^\]]*)\]$/i))) {
      const end = lines.findIndex((l, k) => k > i && /^\[\/gallery\]$/i.test(l.trim()));
      if (end !== -1) {
        flush();
        const a = parseAttrs(m[1]);
        blocks.push({ type: "gallery", columns: clampColumns(Number(a.columns ?? 3), 1, 6, 3), images: parseImages(lines.slice(i + 1, end)) });
        i = end;
        continue;
      }
    }

    if (/^\[columns\b[^\]]*\]$/i.test(t)) {
      const end = lines.findIndex((l, k) => k > i && /^\[\/columns\]$/i.test(l.trim()));
      if (end !== -1) {
        flush();
        const inner = lines.slice(i + 1, end).join("\n");
        const columns = [...inner.matchAll(/\[column\b[^\]]*\]([\s\S]*?)\[\/column\]/gi)].map((c) => c[1].trim());
        blocks.push({ type: "columns", columns: columns.length ? columns : [inner] });
        i = end;
        continue;
      }
    }

    const video = videoEmbed(t);
    if (video) {
      flush();
      blocks.push({ type: "embed", ...video, url: t });
      continue;
    }

    md.push(line);
  }
  flush();
  return blocks;
}

/** True when the content holds anything that links out to a product (used for the disclosure note). */
export function hasAffiliateContent(blocks: ContentBlock[]) {
  return blocks.some((b) => b.type === "product" || b.type === "product-inline" || (b.type === "button" && /^https?:/.test(b.url)));
}

// ---- Headings / table of contents ----

export type TocItem = { id: string; text: string; level: 2 | 3 };

export function slugify(text: string) {
  return (
    text
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/[\s-]+/g, "-") || "section"
  );
}

/** Gives each heading a unique id, in document order. One per rendered article. */
export function createSlugger(prefix = "") {
  const seen = new Map<string, number>();
  return (text: string) => {
    const base = prefix + slugify(text);
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return n ? `${base}-${n}` : base;
  };
}

/** Strips inline Markdown so heading text matches what the renderer outputs. */
export function plainInline(md: string) {
  return md
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/[*_`~]/g, "")
    .replace(/\s+#+\s*$/, "")
    .trim();
}

export function extractToc(blocks: ContentBlock[]): TocItem[] {
  const slug = createSlugger();
  const items: TocItem[] = [];
  for (const b of blocks) {
    if (b.type !== "markdown") continue;
    let fence: string | null = null;
    for (const line of b.text.split("\n")) {
      const f = line.trim().match(/^(`{3,}|~{3,})/);
      if (f) {
        fence = fence ? (line.trim().startsWith(fence) ? null : fence) : f[1];
        continue;
      }
      if (fence) continue;
      const h = line.match(/^(#{1,6})\s+(.+?)\s*$/);
      if (!h) continue;
      const text = plainInline(h[2]);
      const id = slug(text); // every heading consumes an id, same as the renderer
      if (h[1].length === 2 || h[1].length === 3) items.push({ id, text, level: h[1].length as 2 | 3 });
    }
  }
  return items;
}
