"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { AffiliateProductCard } from "@/components/blog/affiliate-product-card";
import { defaultDesign, toAffiliateProduct, type ProductDesign, type ProductRow } from "@/lib/products";
import { MediaModal } from "../../_components/media-modal";
import { saveProduct, type ProductFormState } from "./actions";

const presets: Record<string, Partial<ProductDesign>> = {
  "Brand pink": { accentColor: "#f72585", buttonColor: "#f72585", buttonTextColor: "#ffffff", background: "#ffffff", borderColor: "#e5e7eb", radius: 24, shadow: true },
  "Amazon orange": { accentColor: "#ff9900", buttonColor: "#ffd814", buttonTextColor: "#0f1111", background: "#ffffff", borderColor: "#d5d9d9", radius: 8, shadow: false },
  "Clean green": { accentColor: "#10b981", buttonColor: "#059669", buttonTextColor: "#ffffff", background: "#f0fdf4", borderColor: "#bbf7d0", radius: 16, shadow: true },
  "Dark luxe": { accentColor: "#d4af37", buttonColor: "#111827", buttonTextColor: "#ffffff", background: "#fffdf7", borderColor: "#e7d9a8", radius: 4, shadow: true },
};

export function ProductDesigner({ product, message }: { product: ProductRow | null; message?: string }) {
  const [state, action, pending] = useActionState<ProductFormState, FormData>(saveProduct.bind(null, product?.id ?? null), message ? { message } : {});
  const [p, setP] = useState({
    name: product?.name ?? "",
    url: product?.url ?? "",
    imageUrl: product?.imageUrl ?? "",
    imageAlt: product?.imageAlt ?? "",
    price: product?.price ?? "",
    rating: product?.rating ?? "",
    badge: product?.badge ?? "",
    description: product?.description ?? "",
    pros: (product?.pros ?? []).join("\n"),
    cons: (product?.cons ?? []).join("\n"),
    buttonText: product?.buttonText ?? "Check price",
  });
  const [d, setD] = useState<Required<ProductDesign>>({ ...defaultDesign, ...((product?.design as ProductDesign) ?? {}) });
  const [media, setMedia] = useState(false);
  const set = (k: keyof typeof p) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setP((x) => ({ ...x, [k]: e.target.value }));
  const setDesign = <K extends keyof ProductDesign>(k: K, v: ProductDesign[K]) => setD((x) => ({ ...x, [k]: v }));

  const previewRow = {
    id: product?.id ?? 0,
    ...p,
    imageUrl: p.imageUrl || null,
    pros: p.pros.split("\n").map((s) => s.trim()).filter(Boolean),
    cons: p.cons.split("\n").map((s) => s.trim()).filter(Boolean),
    design: d,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as ProductRow;
  const preview = toAffiliateProduct(previewRow);

  const color = (k: "accentColor" | "buttonColor" | "buttonTextColor" | "background" | "borderColor", label: string) => (
    <tr>
      <th>{label}</th>
      <td className="color-row">
        <input type="color" value={d[k]} onChange={(e) => setDesign(k, e.target.value)} aria-label={label} />
        <input type="text" name={k} value={d[k]} onChange={(e) => setDesign(k, e.target.value)} className="small-text" style={{ width: 90 }} />
      </td>
    </tr>
  );

  return (
    <div className="wrap">
      <h1 className="wp-heading-inline">{product ? "Edit Product" : "Add New Product"}</h1>
      {product && <Link href="/admin/products/new" className="page-title-action">Add New Product</Link>}
      <hr className="wp-header-end" />
      {state.error && <div className="notice notice-error"><p>{state.error}</p></div>}
      {state.message && <div className="notice notice-success"><p>{state.message}</p></div>}
      {product && (
        <div className="notice notice-info">
          <p>
            Shortcode: <code>[product id=&quot;{product.id}&quot;]</code>. Paste it on its own line in any post, or use the Affiliate Product button in the editor.
          </p>
        </div>
      )}
      <form action={action}>
        <div id="poststuff">
          <div id="post-body">
            <div id="post-body-content">
              <div className="postbox">
                <div className="postbox-header"><h2 className="hndle">Product details</h2></div>
                <div className="inside">
                  <table className="form-table">
                    <tbody>
                      <tr><th><label htmlFor="name">Product name</label></th><td><input id="name" name="name" value={p.name} onChange={set("name")} className="large-text" required /></td></tr>
                      <tr>
                        <th><label htmlFor="url">Product URL</label></th>
                        <td>
                          <input id="url" name="url" type="url" value={p.url} onChange={set("url")} className="large-text" placeholder="https://www.amazon.com/dp/…?tag=yourtag-20" required />
                          <p className="description">Your affiliate link. The image, title and button all go here (opens in a new tab, rel=&quot;sponsored nofollow&quot;).</p>
                        </td>
                      </tr>
                      <tr>
                        <th>Product image</th>
                        <td>
                          <input type="hidden" name="imageUrl" value={p.imageUrl} />
                          {p.imageUrl ? (
                            <>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={p.imageUrl} alt="" style={{ maxHeight: 140, display: "block", marginBottom: 8, background: "#fff", border: "1px solid #dcdcde" }} />
                              <button type="button" className="button" onClick={() => setMedia(true)}>Replace image</button>{" "}
                              <button type="button" className="button-link-delete" onClick={() => setP((x) => ({ ...x, imageUrl: "" }))}>Remove</button>
                            </>
                          ) : (
                            <button type="button" className="button" onClick={() => setMedia(true)}>Upload or choose image</button>
                          )}
                          <input type="text" value={p.imageUrl} onChange={set("imageUrl")} placeholder="…or paste an https image URL" className="large-text" style={{ marginTop: 8 }} />
                        </td>
                      </tr>
                      <tr><th><label htmlFor="imageAlt">Image alt text</label></th><td><input id="imageAlt" name="imageAlt" value={p.imageAlt} onChange={set("imageAlt")} className="large-text" /></td></tr>
                      <tr><th><label htmlFor="price">Price</label></th><td><input id="price" name="price" value={p.price} onChange={set("price")} className="regular-text" placeholder="$12.99" /></td></tr>
                      <tr><th><label htmlFor="rating">Rating (0–5)</label></th><td><input id="rating" name="rating" type="number" step="0.1" min="0" max="5" value={p.rating} onChange={set("rating")} className="small-text" style={{ width: 90 }} /></td></tr>
                      <tr><th><label htmlFor="badge">Badge</label></th><td><input id="badge" name="badge" value={p.badge} onChange={set("badge")} className="regular-text" placeholder="Best overall" /></td></tr>
                      <tr><th><label htmlFor="description">Short description</label></th><td><textarea id="description" name="description" value={p.description} onChange={set("description")} rows={3} className="large-text" /></td></tr>
                      <tr><th><label htmlFor="pros">Pros</label></th><td><textarea id="pros" name="pros" value={p.pros} onChange={set("pros")} rows={4} className="large-text" placeholder="One per line" /></td></tr>
                      <tr><th><label htmlFor="cons">Cons</label></th><td><textarea id="cons" name="cons" value={p.cons} onChange={set("cons")} rows={3} className="large-text" placeholder="One per line" /></td></tr>
                      <tr><th><label htmlFor="buttonText">Button text</label></th><td><input id="buttonText" name="buttonText" value={p.buttonText} onChange={set("buttonText")} className="regular-text" /></td></tr>
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="postbox">
                <div className="postbox-header"><h2 className="hndle">Live preview</h2></div>
                <div className="inside">
                  <div className="product-preview">
                    {preview.title && preview.url ? <AffiliateProductCard product={preview} /> : <p className="description">Add a name and a product URL to see the card.</p>}
                  </div>
                </div>
              </div>
            </div>

            <div>
              <div className="postbox" id="submitdiv">
                <div className="postbox-header"><h2 className="hndle">Publish</h2></div>
                <div className="inside">
                  <div id="major-publishing-actions">
                    <Link href="/admin/products">Back to products</Link>
                    <button className="button button-primary button-large" disabled={pending}>{pending ? "Saving…" : product ? "Update" : "Save Product"}</button>
                  </div>
                </div>
              </div>
              <div className="postbox">
                <div className="postbox-header"><h2 className="hndle">Design</h2></div>
                <div className="inside">
                  <p style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                    {Object.entries(presets).map(([name, preset]) => (
                      <button key={name} type="button" className="button button-small" onClick={() => setD((x) => ({ ...x, ...preset }))}>{name}</button>
                    ))}
                  </p>
                  <table className="form-table" style={{ marginTop: 0 }}>
                    <tbody>
                      <tr>
                        <th>Layout</th>
                        <td>
                          <select name="layout" value={d.layout} onChange={(e) => setDesign("layout", e.target.value as ProductDesign["layout"])}>
                            <option value="horizontal">Horizontal (image left)</option>
                            <option value="vertical">Vertical card</option>
                            <option value="compact">Compact bar</option>
                          </select>
                        </td>
                      </tr>
                      <tr>
                        <th>Image size</th>
                        <td>
                          <select name="imageSize" value={d.imageSize} onChange={(e) => setDesign("imageSize", e.target.value as ProductDesign["imageSize"])}>
                            <option value="small">Small</option>
                            <option value="medium">Medium</option>
                            <option value="large">Large</option>
                          </select>
                        </td>
                      </tr>
                      {color("accentColor", "Accent")}
                      {color("buttonColor", "Button")}
                      {color("buttonTextColor", "Button text")}
                      {color("background", "Background")}
                      {color("borderColor", "Border")}
                      <tr>
                        <th>Corner radius</th>
                        <td>
                          <input type="range" name="radius" min={0} max={40} value={d.radius} onChange={(e) => setDesign("radius", Number(e.target.value))} /> {d.radius}px
                        </td>
                      </tr>
                      <tr><th>Shadow</th><td><input type="checkbox" name="shadow" checked={d.shadow} onChange={(e) => setDesign("shadow", e.target.checked)} /></td></tr>
                      <tr><th>Show rating</th><td><input type="checkbox" name="showRating" checked={d.showRating} onChange={(e) => setDesign("showRating", e.target.checked)} /></td></tr>
                      <tr><th>Show pros &amp; cons</th><td><input type="checkbox" name="showPros" checked={d.showPros} onChange={(e) => setDesign("showPros", e.target.checked)} /></td></tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      </form>
      {media && (
        <MediaModal
          title="Product image"
          button="Use this image"
          onClose={() => setMedia(false)}
          onSelect={(items) => {
            setP((x) => ({ ...x, imageUrl: items[0].url, imageAlt: x.imageAlt || items[0].alt }));
            setMedia(false);
          }}
        />
      )}
    </div>
  );
}
