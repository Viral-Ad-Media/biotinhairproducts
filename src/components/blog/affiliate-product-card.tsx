import { safeUrl } from "./content-blocks";

/**
 * An affiliate product as the admin panel stores it. The image and the button both link to `url`.
 * `layout` and `accentColor` let the editor choose how the card looks.
 */
export type AffiliateProduct = {
  title: string;
  image: string;
  url: string;
  imageAlt?: string;
  price?: string;
  badge?: string; // e.g. "Our top pick", "Best value"
  rating?: number; // 0-5
  description?: string;
  pros?: string[];
  cons?: string[];
  buttonText?: string;
  layout?: "horizontal" | "vertical" | "compact";
  accentColor?: string; // any CSS hex colour, defaults to the brand pink
  /** Extra styling set in the admin's product designer (Affiliate Products > Design). */
  design?: {
    buttonColor?: string;
    buttonTextColor?: string;
    background?: string;
    borderColor?: string;
    radius?: number;
    shadow?: boolean;
    imageSize?: "small" | "medium" | "large";
    showPros?: boolean;
    showRating?: boolean;
  };
};

const hex = (c?: string) => (c && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(c) ? c : undefined);

const LINK_REL = "sponsored nofollow noopener noreferrer";

function accent(color?: string) {
  return color && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(color) ? color : "#f72585";
}

export function StarRating({ value, className = "" }: { value: number; className?: string }) {
  const v = Math.max(0, Math.min(5, value));
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`} aria-label={`Rated ${v.toFixed(1)} out of 5`}>
      <span className="relative inline-block text-base leading-none tracking-[0.1em]" aria-hidden>
        <span className="text-black/15">★★★★★</span>
        <span className="absolute inset-0 overflow-hidden whitespace-nowrap text-amber-400" style={{ width: `${(v / 5) * 100}%` }}>
          ★★★★★
        </span>
      </span>
      <span className="text-sm font-semibold text-ink">{v.toFixed(1)}</span>
    </span>
  );
}

function ProsCons({ pros, cons }: { pros?: string[]; cons?: string[] }) {
  if (!pros?.length && !cons?.length) return null;
  return (
    <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
      {!!pros?.length && (
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">What we like</p>
          <ul className="mt-2 space-y-1.5">
            {pros.map((p) => (
              <li key={p} className="flex gap-2 text-ink-soft">
                <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-700">✓</span>
                {p}
              </li>
            ))}
          </ul>
        </div>
      )}
      {!!cons?.length && (
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-rose-700">Keep in mind</p>
          <ul className="mt-2 space-y-1.5">
            {cons.map((c) => (
              <li key={c} className="flex gap-2 text-ink-soft">
                <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-rose-100 text-[10px] font-bold text-rose-700">–</span>
                {c}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Product box for affiliate links. Renders nothing if the link or image isn't a safe URL. */
export function AffiliateProductCard({ product }: { product: AffiliateProduct }) {
  const url = safeUrl(product.url);
  const image = safeUrl(product.image);
  if (!url || !product.title) return null;
  const color = accent(product.accentColor);
  const layout = product.layout ?? "horizontal";
  const d = product.design ?? {};
  const buttonBg = hex(d.buttonColor) ?? color;
  const showRating = d.showRating !== false && product.rating !== undefined;
  const boxStyle: React.CSSProperties = {
    ...(hex(d.background) ? { backgroundColor: hex(d.background) } : {}),
    ...(hex(d.borderColor) ? { borderColor: hex(d.borderColor) } : {}),
    ...(d.radius !== undefined ? { borderRadius: Math.max(0, Math.min(40, d.radius)) } : {}),
    ...(d.shadow === false ? { boxShadow: "none" } : {}),
  };
  const imageHeight = { small: "h-48", medium: "h-64", large: "h-80" }[d.imageSize ?? "medium"];
  const button = (
    <a
      href={url}
      target="_blank"
      rel={LINK_REL}
      className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-white no-underline shadow-lg transition hover:-translate-y-0.5 hover:brightness-110"
      style={{ backgroundColor: buttonBg, color: hex(d.buttonTextColor), boxShadow: d.shadow === false ? "none" : `0 10px 24px -10px ${buttonBg}` }}
    >
      {product.buttonText || "Check price"} <span aria-hidden>↗</span>
    </a>
  );
  const img = image && (
    <a href={url} target="_blank" rel={LINK_REL} className="group/img block" aria-label={`${product.title} (opens retailer site)`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- product images can be on any host */}
      <img
        src={image}
        alt={product.imageAlt ?? product.title}
        loading="lazy"
        className="mx-auto max-h-full w-auto object-contain transition duration-300 group-hover/img:scale-105"
      />
    </a>
  );
  const badge = product.badge && (
    <span className="absolute left-0 top-5 z-10 rounded-r-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-white shadow" style={{ backgroundColor: color }}>
      {product.badge}
    </span>
  );

  if (layout === "compact") {
    return (
      <aside className="not-prose my-8 flex items-center gap-4 rounded-2xl border border-black/10 bg-white p-4 shadow-sm" style={{ ...boxStyle, borderLeft: `4px solid ${color}` }}>
        {img && <div className="flex size-20 shrink-0 items-center justify-center">{img}</div>}
        <div className="min-w-0 flex-1">
          {product.badge && <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color }}>{product.badge}</p>}
          <p className="font-serif text-lg leading-snug text-ink">{product.title}</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            {showRating && <StarRating value={product.rating!} />}
            {product.price && <span className="text-sm font-semibold text-ink">{product.price}</span>}
          </div>
        </div>
        <div className="hidden shrink-0 sm:block">{button}</div>
        <div className="sm:hidden">
          <a href={url} target="_blank" rel={LINK_REL} className="grid size-10 place-items-center rounded-full text-white" style={{ backgroundColor: buttonBg }} aria-label={product.buttonText || "Check price"}>
            ↗
          </a>
        </div>
      </aside>
    );
  }

  const vertical = layout === "vertical";
  return (
    <aside
      className={`not-prose relative my-10 overflow-hidden rounded-3xl border border-black/10 bg-white shadow-[0_20px_50px_-25px_rgba(0,0,0,0.25)] ${vertical ? "mx-auto max-w-sm" : ""}`}
      style={boxStyle}
    >
      <div className="h-1.5 w-full" style={{ background: `linear-gradient(90deg, ${color}, ${color}55)` }} />
      {badge}
      <div className={vertical ? "flex flex-col" : "grid sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"}>
        {img && (
          <div className={`flex items-center justify-center p-6 pt-12 ${vertical ? imageHeight : `${imageHeight} sm:h-auto sm:min-h-72`}`} style={{ backgroundColor: `${color}0d` }}>
            {img}
          </div>
        )}
        <div className="flex flex-col p-6 sm:p-7">
          <p className="font-serif text-2xl leading-snug text-ink">{product.title}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            {showRating && <StarRating value={product.rating!} />}
            {product.price && <span className="text-lg font-bold text-ink">{product.price}</span>}
          </div>
          {product.description && <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">{product.description}</p>}
          {d.showPros !== false && <ProsCons pros={product.pros} cons={product.cons} />}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {button}
            <span className="text-xs text-muted">We may earn a commission.</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
