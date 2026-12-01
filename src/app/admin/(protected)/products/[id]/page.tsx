import type { Metadata } from "next";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { pageGuard } from "../../../_components/ui";
import { ProductDesigner } from "../product-designer";

export const metadata: Metadata = { title: "Edit Product" };

export default async function EditProduct({ params, searchParams }: PageProps<"/admin/products/[id]">) {
  await pageGuard("manage_products");
  const { id } = await params;
  const sp = (await searchParams) as { message?: string };
  const [product] = await db!.select().from(schema.product).where(eq(schema.product.id, Number(id) || 0)).limit(1);
  if (!product) notFound();
  return <ProductDesigner key={product.updatedAt.toISOString()} product={product} message={sp.message ? "Product saved." : undefined} />;
}
