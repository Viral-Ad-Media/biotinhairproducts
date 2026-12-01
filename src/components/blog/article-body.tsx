import { Markdown, proseClasses } from "@/components/markdown";
import { AffiliateProductCard, type AffiliateProduct } from "./affiliate-product-card";
import { createSlugger, parseContent, type ContentBlock } from "./content-blocks";

const galleryCols: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-2 sm:grid-cols-3",
  4: "grid-cols-2 sm:grid-cols-4",
  5: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5",
  6: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6",
};
const columnCols: Record<number, string> = { 1: "", 2: "md:grid-cols-2", 3: "md:grid-cols-3", 4: "sm:grid-cols-2 lg:grid-cols-4" };

function Block({ block, products, slug, index }: { block: ContentBlock; products: Record<string, AffiliateProduct>; slug: (t: string) => string; index: number }) {
  switch (block.type) {
    case "markdown":
      return <Markdown slug={slug} bare>{block.text}</Markdown>;
    case "product": {
      const p = products[block.id];
      return p ? <AffiliateProductCard product={p} /> : null;
    }
    case "product-inline":
      return <AffiliateProductCard product={block.product} />;
    case "gallery":
      return (
        <div className={`not-prose my-8 grid gap-3 ${galleryCols[block.columns] ?? galleryCols[3]}`}>
          {block.images.map((img, i) => (
            <a key={img.src + i} href={img.src} target="_blank" rel="noopener" className="group block overflow-hidden rounded-2xl bg-brand-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.src} alt={img.alt} loading="lazy" className="aspect-square w-full object-cover transition duration-500 group-hover:scale-105" />
            </a>
          ))}
        </div>
      );
    case "columns": {
      const n = Math.min(4, block.columns.length);
      return (
        <div className={`my-8 grid gap-8 ${columnCols[n] ?? ""}`}>
          {block.columns.slice(0, 4).map((col, i) => (
            <div key={i} className="min-w-0 [&>*:first-child]:mt-0">
              <Markdown slug={createSlugger(`c${index}-${i}-`)} bare>{col}</Markdown>
            </div>
          ))}
        </div>
      );
    }
    case "button": {
      const align = { left: "justify-start", center: "justify-center", right: "justify-end" }[block.align];
      const external = /^https?:/.test(block.url);
      return (
        <div className={`not-prose my-8 flex ${align}`}>
          <a
            href={block.url}
            {...(block.newTab ? { target: "_blank" } : {})}
            {...(external ? { rel: `${block.newTab ? "noopener noreferrer " : ""}sponsored nofollow` } : {})}
            className={
              block.style === "outline"
                ? "inline-flex items-center gap-2 rounded-full border-2 border-brand-500 px-7 py-3 font-semibold text-brand-600 transition hover:bg-brand-500 hover:text-white"
                : "inline-flex items-center gap-2 rounded-full bg-brand-500 px-7 py-3 font-semibold text-white shadow-lg shadow-brand-500/30 transition hover:-translate-y-0.5 hover:bg-brand-600"
            }
          >
            {block.label} <span aria-hidden>→</span>
          </a>
        </div>
      );
    }
    case "embed": {
      const src =
        block.provider === "youtube"
          ? `https://www.youtube-nocookie.com/embed/${block.id}`
          : `https://player.vimeo.com/video/${block.id}?dnt=1`;
      return (
        <div className="not-prose my-8 aspect-video overflow-hidden rounded-2xl bg-ink shadow-lg">
          <iframe
            src={src}
            title={block.provider === "youtube" ? "YouTube video" : "Vimeo video"}
            loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            className="size-full"
          />
        </div>
      );
    }
  }
}

/**
 * The article's content: Markdown plus WordPress-style shortcodes (products, galleries, columns,
 * buttons, video embeds). `products` maps a [product id="..."] shortcode to the product to show.
 */
export function ArticleBody({ content, products = {} }: { content: string; products?: Record<string, AffiliateProduct> }) {
  const blocks = parseContent(content);
  const slug = createSlugger();
  return (
    <div className={proseClasses}>
      {blocks.map((b, i) => (
        <Block key={i} block={b} products={products} slug={slug} index={i} />
      ))}
    </div>
  );
}
