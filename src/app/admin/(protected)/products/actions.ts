"use server";

import { desc, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { requireCap } from "@/lib/auth";
import type { ProductDesign } from "@/lib/products";

export type ProductFormState = { error?: string; message?: string };

export async function listProductsForPicker() {
  if (!(await requireCap("edit_posts")) || !db) return [];
  return db.select({ id: schema.product.id, name: schema.product.name, imageUrl: schema.product.imageUrl, price: schema.product.price }).from(schema.product).orderBy(desc(schema.product.updatedAt));
}

const lines = (v: FormDataEntryValue | null) => String(v ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
const color = (v: FormDataEntryValue | null, fallback: string) => (/^#[0-9a-f]{6}$/i.test(String(v)) ? String(v) : fallback);

export async function saveProduct(id: number | null, _prev: ProductFormState, form: FormData): Promise<ProductFormState> {
  if (!(await requireCap("manage_products")) || !db) return { error: "Sorry, you are not allowed to manage products." };
  const name = String(form.get("name") ?? "").trim();
  const url = String(form.get("url") ?? "").trim();
  const imageUrl = String(form.get("imageUrl") ?? "").trim() || null;
  if (!name) return { error: "Add a product name." };
  if (!/^https?:\/\//.test(url)) return { error: "The product URL must start with https://" };
  if (imageUrl && !/^(\/|https:\/\/)/.test(imageUrl)) return { error: "The product image must be from the media library or an https URL." };
  const rating = String(form.get("rating") ?? "").trim();
  if (rating && !(Number(rating) >= 0 && Number(rating) <= 5)) return { error: "Rating must be between 0 and 5." };
  const design: ProductDesign = {
    layout: (["horizontal", "vertical", "compact"].includes(String(form.get("layout"))) ? form.get("layout") : "horizontal") as ProductDesign["layout"],
    accentColor: color(form.get("accentColor"), "#f72585"),
    buttonColor: color(form.get("buttonColor"), "#f72585"),
    buttonTextColor: color(form.get("buttonTextColor"), "#ffffff"),
    background: color(form.get("background"), "#ffffff"),
    borderColor: color(form.get("borderColor"), "#e5e7eb"),
    radius: Math.max(0, Math.min(40, Number(form.get("radius")) || 0)),
    shadow: form.get("shadow") === "on",
    imageSize: (["small", "medium", "large"].includes(String(form.get("imageSize"))) ? form.get("imageSize") : "medium") as ProductDesign["imageSize"],
    showPros: form.get("showPros") === "on",
    showRating: form.get("showRating") === "on",
  };
  const values = {
    name,
    url,
    imageUrl,
    imageAlt: String(form.get("imageAlt") ?? "").trim(),
    price: String(form.get("price") ?? "").trim(),
    rating,
    badge: String(form.get("badge") ?? "").trim(),
    description: String(form.get("description") ?? "").trim(),
    pros: lines(form.get("pros")),
    cons: lines(form.get("cons")),
    buttonText: String(form.get("buttonText") ?? "").trim() || "Check price",
    design,
    updatedAt: new Date(),
  };
  let newId = id;
  if (id) await db.update(schema.product).set(values).where(eq(schema.product.id, id));
  else [{ id: newId }] = await db.insert(schema.product).values(values).returning({ id: schema.product.id });
  revalidatePath("/", "layout");
  if (!id) redirect(`/admin/products/${newId}?message=created`);
  return { message: "Product updated." };
}

export async function deleteProducts(form: FormData) {
  if (!(await requireCap("manage_products")) || !db) return;
  const ids = form.getAll("product").map(Number).filter(Boolean);
  if (ids.length) await db.delete(schema.product).where(inArray(schema.product.id, ids));
  revalidatePath("/", "layout");
  redirect(`/admin/products?notice=${encodeURIComponent(`${ids.length} product${ids.length === 1 ? "" : "s"} deleted.`)}`);
}
