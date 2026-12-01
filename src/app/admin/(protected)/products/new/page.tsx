import type { Metadata } from "next";
import { pageGuard } from "../../../_components/ui";
import { ProductDesigner } from "../product-designer";

export const metadata: Metadata = { title: "Add New Product" };

export default async function NewProduct() {
  await pageGuard("manage_products");
  return <ProductDesigner product={null} />;
}
