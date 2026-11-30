"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireCap } from "@/lib/auth";
import { defaultOptions, setOption, type OptionKey, type Options } from "@/lib/options";

/** Simple settings that a form can edit. Lists, menus and widgets have their own screens. */
const editable = [
  "blogname", "blogdescription", "admin_email", "posts_per_page", "date_format",
  "comments_open", "comment_moderation", "comment_require_name_email",
  "seo_min_score", "seo_title_template", "autosave_interval", "revisions_to_keep",
] as const satisfies readonly OptionKey[];

const limits: Partial<Record<OptionKey, [number, number]>> = {
  posts_per_page: [1, 100],
  seo_min_score: [0, 100],
  autosave_interval: [15, 3600],
  revisions_to_keep: [1, 200],
};

/** Saves the options named in the form's `_keys` field, like WordPress's options.php. */
export async function saveOptions(form: FormData) {
  if (!(await requireCap("manage_options"))) return;
  const back = String(form.get("_back") || "/admin/settings");
  const keys = String(form.get("_keys") ?? "").split(",").filter((k): k is (typeof editable)[number] => (editable as readonly string[]).includes(k));
  for (const key of keys) {
    const def = defaultOptions[key];
    let value: unknown;
    if (typeof def === "boolean") value = form.get(key) === "1";
    else if (typeof def === "number") {
      const n = Math.round(Number(form.get(key)));
      const [min, max] = limits[key] ?? [0, Number.MAX_SAFE_INTEGER];
      value = Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
    } else value = String(form.get(key) ?? "").trim();
    if (key === "admin_email" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value)))
      redirect(`${back}?error=${encodeURIComponent("That email address doesn't look right.")}`);
    if (key === "blogname" && !value) value = defaultOptions.blogname;
    await setOption(key, value as Options[typeof key]);
  }
  revalidatePath("/", "layout");
  redirect(`${back}?notice=${encodeURIComponent("Settings saved.")}`);
}
