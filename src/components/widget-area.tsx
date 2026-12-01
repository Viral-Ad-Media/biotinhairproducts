import Link from "next/link";
import { AffiliateProductCard } from "@/components/blog/affiliate-product-card";
import { Markdown } from "@/components/markdown";
import { getCategories } from "@/lib/categories";
import type { Widget } from "@/lib/options";
import { getPublishedPosts } from "@/lib/posts";
import { getProductsMap } from "@/lib/products";
import { getMenu } from "@/lib/site-options";

const linkProps = (url: string, newTab?: boolean) => (newTab || /^https?:\/\//.test(url) ? { target: "_blank", rel: "noopener noreferrer" } : {});

/** Renders the widgets set in Appearance → Widgets. `dark` is the footer style. */
export async function WidgetList({ widgets, dark = false }: { widgets: Widget[]; dark?: boolean }) {
  if (!widgets.length) return null;
  const needsProducts = widgets.some((w) => w.type === "product");
  const products = needsProducts ? await getProductsMap() : {};
  const titleCls = dark ? "text-sm font-semibold uppercase tracking-wide text-white" : "font-serif text-2xl text-ink";
  const linkCls = dark ? "hover:text-brand-500" : "text-brand-600 hover:underline";
  return (
    <div className="space-y-8">
      {await Promise.all(
        widgets.map(async (w, i) => {
          let body: React.ReactNode = null;
          if (w.type === "text") body = <div className={dark ? "text-sm leading-relaxed [&_a]:underline" : ""}><Markdown bare={dark}>{w.content}</Markdown></div>;
          if (w.type === "recent-posts") {
            const posts = await getPublishedPosts({ limit: w.count });
            body = <ul className="mt-3 space-y-1.5 text-sm">{posts.map((p) => <li key={p.slug}><Link href={`/${p.slug}`} className={linkCls}>{p.title}</Link></li>)}</ul>;
          }
          if (w.type === "categories") {
            const cats = await getCategories();
            body = <ul className="mt-3 space-y-1.5 text-sm">{cats.map((c) => <li key={c.slug}><Link href={`/category/${c.slug}`} className={linkCls}>{c.name}</Link></li>)}</ul>;
          }
          if (w.type === "menu") {
            const items = await getMenu(w.menu);
            body = <ul className="mt-3 space-y-1.5 text-sm">{items.map((m) => <li key={m.url + m.label}><a href={m.url} className={linkCls} {...linkProps(m.url, m.newTab)}>{m.label}</a></li>)}</ul>;
          }
          if (w.type === "product") {
            const p = products[String(w.productId)];
            if (!p) return null;
            body = dark ? (
              <a href={p.url} target="_blank" rel="sponsored nofollow noopener" className="mt-3 flex items-center gap-3 rounded-xl bg-white/5 p-3 text-sm hover:bg-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.image && <img src={p.image} alt={p.imageAlt ?? p.title} className="size-14 rounded-lg bg-white object-contain" />}
                <span><span className="block font-semibold text-white">{p.title}</span>{p.price && <span className="text-white/60">{p.price}</span>}</span>
              </a>
            ) : (
              <AffiliateProductCard product={p} />
            );
          }
          if (!body) return null;
          return (
            <section key={i}>
              {w.title && <p className={titleCls}>{w.title}</p>}
              <div className={w.title && !dark ? "mt-4" : ""}>{body}</div>
            </section>
          );
        }),
      )}
    </div>
  );
}
