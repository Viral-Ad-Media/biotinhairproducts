import type { Metadata } from "next";
import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { getProducts } from "@/lib/products";
import { Notice, fmtDate, pageGuard } from "../../_components/ui";
import { SelectAll } from "../../_components/select-all";
import { deleteProducts } from "./actions";

export const metadata: Metadata = { title: "Affiliate Products" };

export default async function ProductsPage({ searchParams }: PageProps<"/admin/products">) {
  await pageGuard("manage_products");
  const sp = (await searchParams) as { notice?: string };
  const products = await getProducts();
  // Which posts use each product
  const uses = await db!.execute<{ id: string; n: number }>(
    sql`select m[1] as id, count(distinct slug)::int as n from post, regexp_matches(content, '\\[product\\s+id="?(\\d+)', 'g') m where status <> 'trash' group by 1`,
  );
  const used = Object.fromEntries(uses.rows.map((r) => [r.id, r.n]));
  return (
    <div className="wrap">
      <h1 className="wp-heading-inline">Affiliate Products</h1>
      <Link href="/admin/products/new" className="page-title-action">Add New Product</Link>
      <hr className="wp-header-end" />
      {sp.notice && <Notice>{sp.notice}</Notice>}
      <p className="description">
        Each product becomes a card in your posts: the image, title and button all link to the product URL (marked sponsored/nofollow). Insert one with the
        <strong> Affiliate Product</strong> button in the post editor, or paste its shortcode.
      </p>
      <form action={deleteProducts} id="products-form">
        <div className="tablenav top">
          <div className="actions">
            <select name="action" defaultValue="delete" aria-label="Bulk actions">
              <option value="delete">Delete</option>
            </select>
            <button className="button">Apply</button>
          </div>
          <div className="tablenav-pages">{products.length} items</div>
        </div>
        <table className="wp-list-table widefat fixed striped">
          <thead>
            <tr>
              <td className="check-column"><SelectAll form="products-form" name="product" /></td>
              <th style={{ width: 80 }}>Image</th>
              <th>Product</th>
              <th className="column-hide-mobile">Shortcode</th>
              <th className="column-hide-mobile" style={{ width: 90 }}>Price</th>
              <th className="column-hide-mobile" style={{ width: 80 }}>Used in</th>
              <th className="column-date column-hide-mobile">Updated</th>
            </tr>
          </thead>
          <tbody>
            {products.length === 0 && (
              <tr className="no-items"><td colSpan={7}>No products yet. <Link href="/admin/products/new">Add your first one</Link>.</td></tr>
            )}
            {products.map((p) => (
              <tr key={p.id}>
                <th className="check-column"><input type="checkbox" name="product" value={p.id} aria-label={`Select ${p.name}`} /></th>
                <td>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.imageUrl && <img src={p.imageUrl} alt="" className="thumb" style={{ objectFit: "contain", background: "#fff" }} />}
                </td>
                <td>
                  <strong><Link className="row-title" href={`/admin/products/${p.id}`}>{p.name}</Link></strong>
                  {p.badge && <span className="post-state"> — {p.badge}</span>}
                  <div className="row-actions">
                    <span><Link href={`/admin/products/${p.id}`}>Edit &amp; design</Link></span>
                    <span><a href={p.url} target="_blank" rel="noopener">Visit link</a></span>
                  </div>
                </td>
                <td className="column-hide-mobile"><code>[product id=&quot;{p.id}&quot;]</code></td>
                <td className="column-hide-mobile">{p.price || "—"}</td>
                <td className="column-hide-mobile">{used[String(p.id)] ?? 0} posts</td>
                <td className="column-hide-mobile">{fmtDate(p.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </form>
    </div>
  );
}
