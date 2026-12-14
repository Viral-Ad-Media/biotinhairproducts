export const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/['’]/g, "")
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

/** Paths the app already uses at the top level. */
export const RESERVED_SLUGS = new Set(["admin", "api", "blog", "category", "uploads", "media", "tag", "sitemap.xml", "robots.txt", "icon.png", "icon.svg", "favicon.ico", "apple-icon.png", "opengraph-image.jpg", "manifest.webmanifest", "icons", "logo.png", "_next"]);

export const splitList = (s: FormDataEntryValue | null) =>
  String(s ?? "")
    .split(/[,\n]/)
    .map((t) => t.trim())
    .filter(Boolean);
