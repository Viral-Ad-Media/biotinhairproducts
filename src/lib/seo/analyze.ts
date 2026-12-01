/**
 * Rank Math-style SEO analysis for a post, run live in the editor and again on the server before publishing.
 *
 * The checks and their groups follow Rank Math's content analysis (Basic SEO, Additional, Title Readability,
 * Content Readability). Weights add up to 100, so the score reads like Rank Math's 0-100 score. Thresholds
 * also follow the house rules in the n8n "Blog Content Network" workflow: paragraphs of 120 words or less,
 * keyword in the opening 10%, in a subheading and in an image alt, an internal link, a dofollow external
 * link, no H1 in the body, a 60-character SEO title and a 160-character meta description.
 */

export type SeoInput = {
  title: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  excerpt?: string | null;
  slug: string;
  content: string; // Markdown
  focusKeyword?: string | null;
  secondaryKeywords?: string[];
  coverImage?: string | null;
  coverImageAlt?: string | null;
  /** Focus keywords used by other posts (lowercased), for the "keyword not used before" check. */
  otherFocusKeywords?: string[];
  siteHost?: string;
};

export type SeoGroup = "basic" | "additional" | "title" | "content";
export type SeoCheck = {
  id: string;
  group: SeoGroup;
  label: string;
  /** 1 = passed, 0 = failed, between = partly (shown as a warning). */
  result: number;
  weight: number;
  message: string;
};

export type SeoResult = {
  score: number;
  checks: SeoCheck[];
  stats: {
    words: number;
    keywordCount: number;
    density: number;
    secondary: { keyword: string; count: number; density: number; inSubheading: boolean }[];
    longestParagraph: number;
    internalLinks: number;
    externalLinks: number;
    images: number;
  };
};

export const groupLabels: Record<SeoGroup, string> = {
  basic: "Basic SEO",
  additional: "Additional",
  title: "Title Readability",
  content: "Content Readability",
};

export const SEO_TITLE_MAX = 60;
export const META_DESCRIPTION_MAX = 160;
export const META_DESCRIPTION_MIN = 120;

/** Rank Math's power word list (abridged). */
const POWER_WORDS = new Set(
  (
    "amazing awesome best breakthrough brilliant complete critical definitive easy effective essential exclusive " +
    "expert explained proven free guaranteed guide honest huge incredible instantly key latest little-known " +
    "must-have new powerful quick real remarkable revealed safe secret shocking simple smart stunning surprising " +
    "tested tips top truth ultimate unbelievable updated vital warning works review reviews worst mistakes facts " +
    "ultimate step-by-step actually really what why how"
  ).split(" "),
);
const SENTIMENT_WORDS = new Set(
  (
    "best better good great amazing awesome love happy healthy healthier stronger perfect beautiful gorgeous " +
    "shiny fuller thicker effective safe worth bad worst avoid mistake mistakes problem problems warning danger " +
    "risk risks side-effects fail fails failure wrong never stop hate lose loss damaged damage dry brittle"
  ).split(" "),
);

const norm = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function phraseRegex(keyword: string) {
  const pattern = norm(keyword).split(" ").filter(Boolean).map(escapeRe).join("[\\s-]+");
  return new RegExp(`(^|[^a-z0-9])${pattern}(?=$|[^a-z0-9])`, "gi");
}
export function countPhrase(text: string, keyword: string) {
  if (!keyword.trim()) return 0;
  return (norm(text).match(phraseRegex(keyword)) ?? []).length;
}
const hasPhrase = (text: string, keyword: string) => countPhrase(text, keyword) > 0;

const SHORTCODE_LINE = /^\s*\[\/?[a-z]+(?:\s[^\]]*)?\](?:.*\[\/[a-z]+\])?\s*$/i;

/** Splits Markdown into the parts the checks need. Shortcode lines count as layout, not text. */
export function parseMarkdown(md: string) {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const headings: { level: number; text: string }[] = [];
  const paragraphs: string[] = [];
  let buffer: string[] = [];
  let inFence = false;
  const flush = () => {
    if (buffer.length) paragraphs.push(buffer.join(" "));
    buffer = [];
  };
  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence;
      flush();
      continue;
    }
    if (inFence) continue;
    const h = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
    if (h) {
      flush();
      headings.push({ level: h[1].length, text: stripInline(h[2]) });
    } else if (!line.trim() || /^\s*([-*+]|\d+\.)\s|^\s*>|^\s*\|/.test(line) || SHORTCODE_LINE.test(line)) {
      flush();
    } else buffer.push(line.trim());
  }
  flush();

  const links = [...md.matchAll(/(?<!!)\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"([^"]*)")?\s*\)/g)].map((m) => ({ text: m[1], href: m[2], title: m[3] ?? "" }));
  // [button url="..."] and [product id] shortcodes are links too.
  for (const m of md.matchAll(/\[button\s[^\]]*url="([^"]+)"[^\]]*\]/gi)) links.push({ text: "", href: m[1], title: "" });
  const images = [...md.matchAll(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?[^)]*\)/g)].map((m) => ({ alt: m[1], src: m[2] }));
  const products = [...md.matchAll(/\[product\s+id="?(\d+)"?[^\]]*\]/gi)].length;
  const embeds = lines.filter((l) => /^\s*https?:\/\/(www\.)?(youtube\.com|youtu\.be|vimeo\.com)\/\S+\s*$/.test(l)).length;
  const text = plainText(md);
  return { headings, paragraphs: paragraphs.map(stripInline), links, images, products, embeds, text };
}

function stripInline(s: string) {
  return s
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_~`>#]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Visible text of the post: Markdown syntax, image markup and shortcodes removed. */
export function plainText(md: string) {
  return md
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/^\s*\[\/?[a-z]+(?:\s[^\]]*)?\]\s*$/gim, " ")
    .replace(/\[button[^\]]*\]([\s\S]*?)\[\/button\]/gi, "$1")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^\s*\|?[-:| ]+\|?\s*$/gm, " ")
    .replace(/[|*_~`>#]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export const countWords = (text: string) => (text.match(/[a-z0-9]+(?:['’-][a-z0-9]+)*/gi) ?? []).length;

export function isInternalLink(href: string, siteHost?: string) {
  if (href.startsWith("/") || href.startsWith("#")) return true;
  try {
    const host = new URL(href).hostname.replace(/^www\./, "");
    return Boolean(siteHost) && host === siteHost!.replace(/^www\./, "");
  } catch {
    return false;
  }
}

export function effectiveSeoTitle(input: Pick<SeoInput, "title" | "seoTitle">) {
  return (input.seoTitle || input.title).trim();
}
export function effectiveDescription(input: Pick<SeoInput, "seoDescription" | "excerpt">) {
  return (input.seoDescription || input.excerpt || "").trim();
}

export function analyzeSeo(input: SeoInput): SeoResult {
  const kw = (input.focusKeyword ?? "").trim();
  const seoTitle = effectiveSeoTitle(input);
  const description = effectiveDescription(input);
  const parsed = parseMarkdown(input.content);
  const words = countWords(parsed.text);
  const keywordCount = kw ? countPhrase(parsed.text, kw) : 0;
  // Rank Math counts each occurrence of the phrase against the total word count.
  const density = words ? Math.round((keywordCount / words) * 10000) / 100 : 0;
  const subheadings = parsed.headings.filter((h) => h.level >= 2);
  const opening = parsed.text.split(" ").slice(0, Math.max(30, Math.ceil(words * 0.1))).join(" ");
  const internal = parsed.links.filter((l) => isInternalLink(l.href, input.siteHost));
  const external = parsed.links.filter((l) => /^https?:\/\//i.test(l.href) && !isInternalLink(l.href, input.siteHost));
  // In Markdown there's no rel attribute, so an external link is dofollow unless its title says nofollow/sponsored.
  const dofollowExternal = external.filter((l) => !/nofollow|sponsored|ugc/i.test(l.title));
  const allAlts = [input.coverImageAlt ?? "", ...parsed.images.map((i) => i.alt)];
  const imageCount = parsed.images.length + (input.coverImage ? 1 : 0) + parsed.products;
  const paragraphWords = parsed.paragraphs.map(countWords);
  const longestParagraph = paragraphWords.length ? Math.max(...paragraphWords) : 0;
  const titleWords = norm(seoTitle).split(/[^a-z0-9'-]+/).filter(Boolean);
  const needKw = "Set a focus keyword for this content.";
  const checks: SeoCheck[] = [];
  const add = (c: SeoCheck) => checks.push(c);
  const pass = (ok: boolean) => (ok ? 1 : 0);

  // ---- Basic SEO ----
  add({
    id: "kw-in-title", group: "basic", weight: 10, label: "Focus keyword in the SEO title",
    result: pass(!!kw && hasPhrase(seoTitle, kw)),
    message: !kw ? needKw : hasPhrase(seoTitle, kw) ? "Hurray! You're using the focus keyword in the SEO title." : "Add the focus keyword to the SEO title.",
  });
  add({
    id: "kw-in-description", group: "basic", weight: 6, label: "Focus keyword in the meta description",
    result: pass(!!kw && hasPhrase(description, kw)),
    message: !kw ? needKw : hasPhrase(description, kw) ? "Focus keyword used inside the SEO meta description." : "Add the focus keyword to your SEO meta description.",
  });
  const slugText = input.slug.replace(/-/g, " ");
  add({
    id: "kw-in-url", group: "basic", weight: 6, label: "Focus keyword in the URL",
    result: pass(!!kw && hasPhrase(slugText, kw)),
    message: !kw ? needKw : hasPhrase(slugText, kw) ? "Focus keyword used in the URL." : "Use the focus keyword in the URL (slug).",
  });
  add({
    id: "kw-at-start", group: "basic", weight: 6, label: "Focus keyword at the beginning of the content",
    result: pass(!!kw && hasPhrase(opening, kw)),
    message: !kw ? needKw : hasPhrase(opening, kw) ? "Focus keyword appears in the first 10% of the content." : "Use the focus keyword near the beginning of your content (first 10%).",
  });
  add({
    id: "kw-in-content", group: "basic", weight: 6, label: "Focus keyword in the content",
    result: pass(keywordCount > 0),
    message: !kw ? needKw : keywordCount > 0 ? "Focus keyword found in the content." : "Focus keyword doesn't appear in the content.",
  });
  const lengthScore = words >= 2500 ? 1 : words >= 1500 ? 0.8 : words >= 1000 ? 0.6 : words >= 600 ? 0.4 : 0;
  add({
    id: "content-length", group: "basic", weight: 10, label: "Content length",
    result: lengthScore,
    message:
      words >= 2500
        ? `Content is ${words} words long. Good job!`
        : `Content is ${words} words long. ${words < 600 ? "Rank Math wants at least 600 words." : "Consider using at least 2500 words for full marks."}`,
  });

  // ---- Additional ----
  const kwSub = !!kw && subheadings.some((h) => hasPhrase(h.text, kw));
  add({
    id: "kw-in-subheading", group: "additional", weight: 5, label: "Focus keyword in subheadings",
    result: pass(kwSub),
    message: !kw ? needKw : kwSub ? "Focus keyword found in the subheading(s)." : "Use the focus keyword in at least one H2 or H3 subheading.",
  });
  const kwAlt = !!kw && allAlts.some((a) => hasPhrase(a, kw));
  add({
    id: "kw-in-alt", group: "additional", weight: 4, label: "Focus keyword in image alt text",
    result: pass(kwAlt),
    message: !kw ? needKw : kwAlt ? "Focus keyword found in image alt attribute(s)." : "Add an image with your focus keyword as alt text (the featured image alt counts).",
  });
  const densityScore = !kw ? 0 : density >= 1 && density <= 2.5 ? 1 : (density >= 0.5 && density < 1) || (density > 2.5 && density <= 3) ? 0.5 : 0;
  add({
    id: "kw-density", group: "additional", weight: 6, label: "Keyword density",
    result: densityScore,
    message: !kw
      ? needKw
      : `Keyword density is ${density}%. The focus keyword appears ${keywordCount} time${keywordCount === 1 ? "" : "s"}. ${
          density < 1 ? "Aim for 1–2.5% (your workflow targets about 1.7–2.2%)." : density > 2.5 ? "That's too high; aim for 1–2.5%." : "Great!"
        }`,
  });
  const urlLen = input.slug.length + 1;
  add({
    id: "url-length", group: "additional", weight: 3, label: "URL length",
    result: pass(urlLen <= 75),
    message: urlLen <= 75 ? `URL is ${urlLen} characters long. Kudos!` : `URL is ${urlLen} characters long. Keep it under 75.`,
  });
  add({
    id: "external-links", group: "additional", weight: 4, label: "Links to external resources",
    result: pass(external.length > 0),
    message: external.length ? `You're linking to ${external.length} external resource(s).` : "Link out to at least one trustworthy external source.",
  });
  add({
    id: "dofollow-external", group: "additional", weight: 2, label: "At least one dofollow external link",
    result: pass(dofollowExternal.length > 0),
    message: dofollowExternal.length ? "At least one external link is dofollow." : "Add a dofollow external link (affiliate and sponsored links don't count).",
  });
  add({
    id: "internal-links", group: "additional", weight: 5, label: "Internal links",
    result: pass(internal.length > 0),
    message: internal.length ? `You're linking to ${internal.length} other page(s) on this site.` : "Add internal links to other posts on this site.",
  });
  const usedBefore = !!kw && (input.otherFocusKeywords ?? []).includes(norm(kw));
  add({
    id: "kw-not-used", group: "additional", weight: 3, label: "Focus keyword not used before",
    result: pass(!!kw && !usedBefore),
    message: !kw ? needKw : usedBefore ? "You've already used this focus keyword on another post." : "You haven't used this focus keyword before.",
  });
  add({
    id: "seo-title-length", group: "additional", weight: 3, label: "SEO title length",
    result: seoTitle.length >= 30 && seoTitle.length <= SEO_TITLE_MAX ? 1 : seoTitle.length > 0 && seoTitle.length <= 70 ? 0.5 : 0,
    message: `SEO title is ${seoTitle.length} characters. Keep it between 30 and ${SEO_TITLE_MAX} so Google doesn't cut it off.`,
  });
  add({
    id: "description-length", group: "additional", weight: 3, label: "Meta description length",
    result: description.length >= META_DESCRIPTION_MIN && description.length <= META_DESCRIPTION_MAX ? 1 : description.length >= 50 && description.length <= 175 ? 0.5 : 0,
    message: `Meta description is ${description.length} characters. Aim for ${META_DESCRIPTION_MIN}–${META_DESCRIPTION_MAX}.`,
  });

  // ---- Title Readability ----
  const kwPos = kw ? norm(seoTitle).indexOf(norm(kw)) : -1;
  add({
    id: "kw-title-start", group: "title", weight: 3, label: "Focus keyword near the beginning of the title",
    result: pass(kwPos >= 0 && kwPos <= seoTitle.length / 2),
    message: kwPos >= 0 && kwPos <= seoTitle.length / 2 ? "Focus keyword used at the beginning of the SEO title." : "Use the focus keyword near the beginning of the SEO title.",
  });
  const sentiment = titleWords.some((w) => SENTIMENT_WORDS.has(w));
  add({
    id: "title-sentiment", group: "title", weight: 2, label: "Title has a positive or negative sentiment",
    result: pass(sentiment),
    message: sentiment ? "Your title has a positive or a negative sentiment." : "Add an emotional word (e.g. best, healthy, avoid, mistake) to the title.",
  });
  const power = titleWords.some((w) => POWER_WORDS.has(w));
  add({
    id: "title-power-word", group: "title", weight: 2, label: "Title has a power word",
    result: pass(power),
    message: power ? "Your title contains a power word. Booyah!" : "Add a power word (e.g. proven, honest, guide, tested) to the title.",
  });
  const number = /\d/.test(seoTitle);
  add({
    id: "title-number", group: "title", weight: 2, label: "Title has a number",
    result: pass(number),
    message: number ? "You're using a number in your SEO title." : "Add a number to the title (a year, a count or a rating) to improve click-through.",
  });

  // ---- Content Readability ----
  add({
    id: "short-paragraphs", group: "content", weight: 3, label: "Short paragraphs",
    result: pass(longestParagraph <= 120),
    message: longestParagraph <= 120 ? "You're using short paragraphs." : `Your longest paragraph is ${longestParagraph} words. Keep paragraphs to 120 words or less.`,
  });
  const hasMedia = imageCount + parsed.embeds > 0;
  add({
    id: "has-media", group: "content", weight: 3, label: "Images or videos",
    result: pass(hasMedia),
    message: hasMedia ? "Your content contains images and/or video(s)." : "Add a featured image, an image in the content, or a video.",
  });
  const noH1 = !parsed.headings.some((h) => h.level === 1);
  const structured = subheadings.length >= 2 && noH1;
  add({
    id: "structure", group: "content", weight: 3, label: "Uses subheadings and no extra H1",
    result: structured ? 1 : subheadings.length >= 1 ? 0.5 : 0,
    message: !noH1
      ? "Don't use an H1 (#) in the content; the post title is already the H1."
      : structured
        ? "Content is split into sections with subheadings (they feed the table of contents)."
        : "Break the content into sections with at least two H2 subheadings.",
  });

  const total = checks.reduce((s, c) => s + c.weight, 0);
  const earned = checks.reduce((s, c) => s + c.weight * c.result, 0);

  const secondary = (input.secondaryKeywords ?? [])
    .map((k) => k.trim())
    .filter(Boolean)
    .map((k) => {
      const count = countPhrase(parsed.text, k);
      return { keyword: k, count, density: words ? Math.round((count / words) * 10000) / 100 : 0, inSubheading: subheadings.some((h) => hasPhrase(h.text, k)) };
    });

  return {
    score: Math.round((earned / total) * 100),
    checks,
    stats: { words, keywordCount, density, secondary, longestParagraph, internalLinks: internal.length, externalLinks: external.length, images: imageCount },
  };
}

export function scoreColor(score: number) {
  return score >= 80 ? "good" : score >= 50 ? "ok" : "bad";
}
