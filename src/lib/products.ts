import { desc } from "drizzle-orm";
import { db, schema } from "@/db";

export type ProductDesign = {
  layout?: "horizontal" | "vertical" | "compact";
  accentColor?: string; // badge, rating stars, border highlight
  buttonColor?: string;
  buttonTextColor?: string;
  background?: string;
  borderColor?: string;
  radius?: number; // px
  shadow?: boolean;
  imageSize?: "small" | "medium" | "large";
  showPros?: boolean;
  showRating?: boolean;
  align?: "left" | "center";
};

export const defaultDesign: Required<ProductDesign> = {
  layout: "horizontal",
  accentColor: "#f72585",
  buttonColor: "#f72585",
  buttonTextColor: "#ffffff",
  background: "#ffffff",
  borderColor: "#e5e7eb",
  radius: 16,
  shadow: true,
  imageSize: "medium",
  showPros: true,
  showRating: true,
  align: "left",
};

export type ProductRow = typeof schema.product.$inferSelect;

/** The shape the public AffiliateProductCard takes (src/components/blog/affiliate-product-card.tsx). */
export type AffiliateProduct = {
  title: string;
  image: string;
  url: string;
  imageAlt?: string;
  price?: string;
  badge?: string;
  rating?: number;
  description?: string;
  pros?: string[];
  cons?: string[];
  buttonText?: string;
  layout?: "horizontal" | "vertical" | "compact";
  accentColor?: string;
  design?: Required<ProductDesign>;
};

export function toAffiliateProduct(p: ProductRow): AffiliateProduct {
  const design = { ...defaultDesign, ...(p.design as ProductDesign) };
  const rating = Number.parseFloat(p.rating);
  return {
    title: p.name,
    image: p.imageUrl ?? "",
    url: p.url,
    imageAlt: p.imageAlt || p.name,
    price: p.price || undefined,
    badge: p.badge || undefined,
    rating: Number.isFinite(rating) ? Math.max(0, Math.min(5, rating)) : undefined,
    description: p.description || undefined,
    pros: p.pros.length ? p.pros : undefined,
    cons: p.cons.length ? p.cons : undefined,
    buttonText: p.buttonText || undefined,
    layout: design.layout,
    accentColor: design.accentColor,
    design,
  };
}

export async function getProducts(): Promise<ProductRow[]> {
  if (!db) return [];
  return db.select().from(schema.product).orderBy(desc(schema.product.updatedAt));
}

/** Products keyed by id, for [product id="N"] shortcodes in posts. */
export async function getProductsMap(): Promise<Record<string, AffiliateProduct>> {
  if (!db) return {};
  try {
    const rows = await db.select().from(schema.product);
    return Object.fromEntries(rows.map((p) => [String(p.id), toAffiliateProduct(p)]));
  } catch {
    return {};
  }
}
