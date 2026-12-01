"use server";

import { revalidatePath } from "next/cache";
import { requireCap } from "@/lib/auth";
import { setOption, type MenuItem, type Widget, type WidgetArea } from "@/lib/options";

const clean = (s: unknown, max = 300) => String(s ?? "").trim().slice(0, max);
const safeUrl = (u: string) => (/^(https?:\/\/|\/|#|mailto:)/i.test(u) ? u : `/${u.replace(/^\/+/, "")}`);

export async function saveMenu(location: "header" | "footer", items: MenuItem[]) {
  if (!(await requireCap("manage_options"))) return { ok: false, message: "You can't edit menus." };
  const cleaned = items
    .map((i) => ({ label: clean(i.label, 80), url: safeUrl(clean(i.url, 500)), ...(i.newTab ? { newTab: true } : {}) }))
    .filter((i) => i.label && i.url)
    .slice(0, 30);
  await setOption(location === "header" ? "menu_header" : "menu_footer", cleaned);
  revalidatePath("/", "layout");
  return { ok: true, message: `${location === "header" ? "Header" : "Footer"} menu saved.` };
}

const areas: WidgetArea[] = ["footer-1", "footer-2", "footer-3", "after-post"];

export async function saveWidgets(widgets: Record<WidgetArea, Widget[]>) {
  if (!(await requireCap("manage_options"))) return { ok: false, message: "You can't edit widgets." };
  const out = {} as Record<WidgetArea, Widget[]>;
  for (const a of areas) {
    out[a] = (widgets[a] ?? []).slice(0, 10).flatMap((w): Widget[] => {
      const title = clean(w.title, 120);
      switch (w.type) {
        case "text": return [{ type: "text", title, content: clean(w.content, 5000) }];
        case "recent-posts": return [{ type: "recent-posts", title, count: Math.min(10, Math.max(1, Number(w.count) || 5)) }];
        case "categories": return [{ type: "categories", title }];
        case "menu": return [{ type: "menu", title, menu: w.menu === "header" ? "header" : "footer" }];
        case "product": return Number(w.productId) > 0 ? [{ type: "product", title, productId: Number(w.productId) }] : [];
        default: return [];
      }
    });
  }
  await setOption("widgets", out);
  revalidatePath("/", "layout");
  return { ok: true, message: "Widgets saved." };
}
