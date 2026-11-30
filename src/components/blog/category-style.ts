import { categories, isCategory } from "@/lib/categories";

/** Visual accents per category. Class strings are literal so Tailwind picks them up. */
const styles: Record<string, { chip: string; dot: string; tile: string; icon: string }> = {
  reviews: { chip: "bg-brand-50 text-brand-700 ring-brand-500/20", dot: "bg-brand-500", tile: "from-brand-500 to-brand-700", icon: "★" },
  benefit: { chip: "bg-amber-50 text-amber-800 ring-amber-500/25", dot: "bg-amber-500", tile: "from-amber-400 to-orange-500", icon: "✦" },
  "where-to-buy": { chip: "bg-teal-50 text-teal-800 ring-teal-500/25", dot: "bg-teal-500", tile: "from-teal-400 to-emerald-600", icon: "➜" },
  "biotin-hair": { chip: "bg-violet-50 text-violet-800 ring-violet-500/25", dot: "bg-violet-500", tile: "from-violet-500 to-fuchsia-600", icon: "❋" },
};
const fallback = { chip: "bg-zinc-100 text-zinc-700 ring-zinc-400/25", dot: "bg-zinc-400", tile: "from-zinc-500 to-zinc-700", icon: "•" };

export function categoryStyle(slug: string) {
  return styles[slug] ?? fallback;
}

export function categoryName(slug: string) {
  return isCategory(slug) ? categories[slug].name : slug;
}
