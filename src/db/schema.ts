import { pgTable, text, timestamp, boolean, index, integer, jsonb, serial } from "drizzle-orm/pg-core";

// ---- Better Auth tables ----
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  // Better Auth admin plugin
  role: text("role"),
  banned: boolean("banned").default(false),
  banReason: text("ban_reason"),
  banExpires: timestamp("ban_expires"),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  impersonatedBy: text("impersonated_by"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// ---- Site content ----
export const postStatuses = ["draft", "pending", "published", "trash"] as const;
export type PostStatus = (typeof postStatuses)[number];

export const post = pgTable(
  "post",
  {
    slug: text("slug").primaryKey(),
    title: text("title").notNull(),
    excerpt: text("excerpt").notNull(),
    content: text("content").notNull(), // Markdown, rendered without raw HTML
    category: text("category").notNull(),
    tags: text("tags").array().notNull().default([]),
    coverImage: text("cover_image"),
    coverImageAlt: text("cover_image_alt"),
    status: text("status", { enum: postStatuses }).notNull().default("published"),
    authorId: text("author_id"),
    // Rank Math-style SEO fields
    focusKeyword: text("focus_keyword"), // primary keyword
    secondaryKeywords: text("secondary_keywords").array().notNull().default([]),
    seoTitle: text("seo_title"),
    seoDescription: text("seo_description"),
    seoScore: integer("seo_score"), // last computed 0-100 score, cached for lists
    showToc: boolean("show_toc").notNull().default(true), // table of contents widget on/off
    publishedAt: timestamp("published_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [index("post_category_idx").on(t.category), index("post_published_idx").on(t.publishedAt)],
);

export type PostRow = typeof post.$inferSelect;

export const category = pgTable("category", {
  slug: text("slug").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull().default(""),
});

export const page = pgTable("page", {
  slug: text("slug").primaryKey(),
  title: text("title").notNull(),
  content: text("content").notNull(),
  status: text("status", { enum: postStatuses }).notNull().default("draft"),
  seoTitle: text("seo_title"),
  seoDescription: text("seo_description"),
  authorId: text("author_id"),
  publishedAt: timestamp("published_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const commentStatuses = ["pending", "approved", "spam", "trash"] as const;
export type CommentStatus = (typeof commentStatuses)[number];

export const comment = pgTable(
  "comment",
  {
    id: serial("id").primaryKey(),
    postSlug: text("post_slug").notNull(),
    authorName: text("author_name").notNull(),
    authorEmail: text("author_email").notNull(),
    content: text("content").notNull(),
    status: text("status", { enum: commentStatuses }).notNull().default("pending"),
    ip: text("ip"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("comment_post_idx").on(t.postSlug), index("comment_status_idx").on(t.status)],
);

export const media = pgTable("media", {
  id: serial("id").primaryKey(),
  url: text("url").notNull().unique(), // /uploads/... for bundled images, /media/<id>/<name> for uploads
  filename: text("filename").notNull(),
  mimeType: text("mime_type").notNull(),
  size: integer("size"),
  width: integer("width"),
  height: integer("height"),
  alt: text("alt").notNull().default(""),
  title: text("title").notNull().default(""),
  data: text("data"), // base64 bytes for files uploaded in /admin (null for files in public/uploads)
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Key/value site options (like wp_options). */
export const setting = pgTable("setting", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
});

/** Saved copies of a post or page, one per save, plus one rolling autosave per author. */
export const revision = pgTable(
  "revision",
  {
    id: serial("id").primaryKey(),
    objectType: text("object_type", { enum: ["post", "page"] }).notNull(),
    objectSlug: text("object_slug").notNull(),
    kind: text("kind", { enum: ["revision", "autosave"] }).notNull().default("revision"),
    title: text("title").notNull(),
    content: text("content").notNull(),
    excerpt: text("excerpt"),
    meta: jsonb("meta"), // SEO fields, tags, cover image etc. at the time of the save
    authorId: text("author_id"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("revision_object_idx").on(t.objectType, t.objectSlug)],
);

export const redirect = pgTable("redirect", {
  id: serial("id").primaryKey(),
  source: text("source").notNull().unique(), // path, e.g. /old-post
  destination: text("destination").notNull(),
  type: integer("type").notNull().default(301), // 301, 302, 307, 308 or 410
  hits: integer("hits").notNull().default(0),
  lastHitAt: timestamp("last_hit_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Affiliate products, inserted in posts with [product id="N"]. */
export const product = pgTable("product", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  url: text("url").notNull(), // affiliate link; the image, title and button all point here
  imageUrl: text("image_url"),
  imageAlt: text("image_alt").notNull().default(""),
  price: text("price").notNull().default(""),
  rating: text("rating").notNull().default(""), // e.g. "4.5"
  badge: text("badge").notNull().default(""), // e.g. "Best overall"
  description: text("description").notNull().default(""),
  pros: text("pros").array().notNull().default([]),
  cons: text("cons").array().notNull().default([]),
  buttonText: text("button_text").notNull().default("Check price"),
  design: jsonb("design").notNull().default({}), // layout, colors, radius, shadow…
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});
