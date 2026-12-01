import { eq } from "drizzle-orm";
import { cache } from "react";
import { db, schema } from "@/db";
import { site } from "@/lib/site";

export type MenuItem = { label: string; url: string; newTab?: boolean };
export type Widget =
  | { type: "text"; title: string; content: string } // Markdown
  | { type: "recent-posts"; title: string; count: number }
  | { type: "categories"; title: string }
  | { type: "menu"; title: string; menu: "header" | "footer" }
  | { type: "product"; title: string; productId: number };
export type WidgetArea = "footer-1" | "footer-2" | "footer-3" | "after-post";

/** All site options with their defaults (like wp_options). */
export const defaultOptions = {
  blogname: site.name,
  blogdescription: site.tagline,
  admin_email: "",
  posts_per_page: 12,
  date_format: "F j, Y",
  comments_open: true,
  comment_moderation: true, // hold every new comment for approval
  comment_require_name_email: true,
  seo_min_score: 80, // posts need this Rank Math-style score to be published
  seo_title_template: "%title% | %sitename%",
  menu_header: [] as MenuItem[], // empty = the category links
  menu_footer: [] as MenuItem[],
  widgets: { "footer-1": [], "footer-2": [], "footer-3": [], "after-post": [] } as Record<WidgetArea, Widget[]>,
  autosave_interval: 60, // seconds
  revisions_to_keep: 25,
};
export type Options = typeof defaultOptions;
export type OptionKey = keyof Options;

/** Reads all options once per request. Falls back to defaults if the database can't be read. */
export const getOptions = cache(async (): Promise<Options> => {
  if (!db) return defaultOptions;
  try {
    const rows = await db.select().from(schema.setting);
    const out = { ...defaultOptions } as Record<string, unknown>;
    for (const r of rows) if (r.key in defaultOptions) out[r.key] = r.value;
    return out as Options;
  } catch {
    return defaultOptions;
  }
});

export async function getOption<K extends OptionKey>(key: K): Promise<Options[K]> {
  return (await getOptions())[key];
}

export async function setOption<K extends OptionKey>(key: K, value: Options[K]) {
  if (!db) throw new Error("No database");
  await db
    .insert(schema.setting)
    .values({ key, value: value as unknown })
    .onConflictDoUpdate({ target: schema.setting.key, set: { value: value as unknown } });
}

export async function deleteOption(key: OptionKey) {
  if (!db) return;
  await db.delete(schema.setting).where(eq(schema.setting.key, key));
}
