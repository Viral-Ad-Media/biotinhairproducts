import type { Metadata } from "next";
import { db, schema } from "@/db";
import { getOptions } from "@/lib/options";
import { pageGuard } from "../../../_components/ui";
import { WidgetsEditor } from "./widgets-editor";

export const metadata: Metadata = { title: "Widgets" };

export default async function WidgetsPage() {
  await pageGuard("manage_options");
  const [opts, products] = await Promise.all([getOptions(), db!.select({ id: schema.product.id, name: schema.product.name }).from(schema.product)]);
  return (
    <div className="wrap">
      <h1>Widgets</h1>
      <p className="description">Widgets fill the three footer columns and the box under every post. Empty footer columns fall back to the default footer.</p>
      <WidgetsEditor initial={opts.widgets} products={products} />
    </div>
  );
}
