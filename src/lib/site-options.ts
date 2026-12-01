/** Public-side getters for Appearance > Menus and Appearance > Widgets. */
import { getCategories } from "@/lib/categories";
import { getOptions, type MenuItem, type Widget, type WidgetArea } from "@/lib/options";

/** Header or footer menu; falls back to the category links when the menu hasn't been set up. */
export async function getMenu(location: "header" | "footer"): Promise<MenuItem[]> {
  const opts = await getOptions();
  const items = location === "header" ? opts.menu_header : opts.menu_footer;
  if (items?.length) return items;
  const cats = await getCategories();
  return [...cats.map((c) => ({ label: c.name, url: `/category/${c.slug}` })), ...(location === "header" ? [{ label: "All articles", url: "/blog" }] : [])];
}

export async function getWidgets(area: WidgetArea): Promise<Widget[]> {
  return (await getOptions()).widgets?.[area] ?? [];
}

export async function getFooterWidgets() {
  const w = (await getOptions()).widgets;
  return [w?.["footer-1"] ?? [], w?.["footer-2"] ?? [], w?.["footer-3"] ?? []];
}
