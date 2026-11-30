import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCategories } from "@/lib/categories";
import { getOptions } from "@/lib/options";
import { getMenu } from "@/lib/site-options";
import { pageGuard } from "../../../_components/ui";
import { MenuEditor } from "./menu-editor";

export const metadata: Metadata = { title: "Menus" };

export default async function MenusPage({ searchParams }: PageProps<"/admin/appearance/menus">) {
  await pageGuard("manage_options");
  const sp = (await searchParams) as { menu?: string };
  const location = sp.menu === "footer" ? "footer" : "header";
  const [opts, current, cats, pages, posts] = await Promise.all([
    getOptions(),
    getMenu(location),
    getCategories(),
    db!.select({ slug: schema.page.slug, title: schema.page.title }).from(schema.page).where(eq(schema.page.status, "published")),
    db!.select({ slug: schema.post.slug, title: schema.post.title }).from(schema.post).where(eq(schema.post.status, "published")).orderBy(desc(schema.post.publishedAt)).limit(30),
  ]);
  const saved = (location === "header" ? opts.menu_header : opts.menu_footer).length > 0;
  return (
    <div className="wrap">
      <h1>Menus</h1>
      <nav className="nav-tab-wrapper">
        <Link href="/admin/appearance/menus?menu=header" className={`nav-tab ${location === "header" ? "nav-tab-active" : ""}`}>Header menu</Link>
        <Link href="/admin/appearance/menus?menu=footer" className={`nav-tab ${location === "footer" ? "nav-tab-active" : ""}`}>Footer menu</Link>
      </nav>
      <MenuEditor
        key={location}
        location={location}
        initial={current}
        usingDefault={!saved}
        sources={{
          Pages: [{ label: "Home", url: "/" }, { label: "Blog", url: "/blog" }, ...pages.map((p) => ({ label: p.title, url: `/${p.slug}` }))],
          Posts: posts.map((p) => ({ label: p.title, url: `/${p.slug}` })),
          Categories: cats.map((c) => ({ label: c.name, url: `/category/${c.slug}` })),
        }}
      />
    </div>
  );
}
