import { count, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/db";
import { getUserSession } from "@/lib/auth";
import { getOption } from "@/lib/options";
import { can, roleLabels } from "@/lib/roles";
import { AdminChrome, type MenuEntry } from "../_components/admin-chrome";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getUserSession();
  if (!session || !db) redirect("/admin/login");
  const role = session.user.role;
  const [[{ pending }], siteName] = await Promise.all([
    db.select({ pending: count() }).from(schema.comment).where(eq(schema.comment.status, "pending")),
    getOption("blogname"),
  ]);

  const menu: MenuEntry[] = [{ href: "/admin", label: "Dashboard", icon: "dashboard", sub: [{ href: "/admin", label: "Home" }] }];
  if (can(role, "edit_posts"))
    menu.push({
      href: "/admin/posts",
      label: "Posts",
      icon: "posts",
      sub: [
        { href: "/admin/posts", label: "All Posts" },
        { href: "/admin/posts/new", label: "Add New Post" },
        ...(can(role, "edit_others_posts")
          ? [
              { href: "/admin/categories", label: "Categories" },
              { href: "/admin/tags", label: "Tags" },
            ]
          : []),
      ],
    });
  if (can(role, "upload_files"))
    menu.push({ href: "/admin/media", label: "Media", icon: "media", sub: [{ href: "/admin/media", label: "Library" }, { href: "/admin/media/new", label: "Add New Media File" }] });
  if (can(role, "edit_pages"))
    menu.push({ href: "/admin/pages", label: "Pages", icon: "pages", sub: [{ href: "/admin/pages", label: "All Pages" }, { href: "/admin/pages/new", label: "Add New Page" }] });
  if (can(role, "moderate_comments")) menu.push({ href: "/admin/comments", label: "Comments", icon: "comments", badge: pending });
  if (can(role, "manage_products"))
    menu.push({
      href: "/admin/products",
      label: "Affiliate Products",
      icon: "products",
      sub: [{ href: "/admin/products", label: "All Products" }, { href: "/admin/products/new", label: "Add New Product" }],
    });
  if (can(role, "edit_others_posts"))
    menu.push({
      href: "/admin/seo",
      label: "Rank Math SEO",
      icon: "seo",
      sub: [{ href: "/admin/seo", label: "SEO Analyzer" }, ...(can(role, "manage_options") ? [{ href: "/admin/seo/settings", label: "Titles & Meta" }] : [])],
    });
  if (can(role, "manage_options"))
    menu.push({
      href: "/admin/appearance/menus",
      label: "Appearance",
      icon: "appearance",
      sub: [{ href: "/admin/appearance/menus", label: "Menus" }, { href: "/admin/appearance/widgets", label: "Widgets" }],
    });
  menu.push(
    can(role, "list_users")
      ? { href: "/admin/users", label: "Users", icon: "users", sub: [{ href: "/admin/users", label: "All Users" }, { href: "/admin/users/new", label: "Add New User" }, { href: "/admin/profile", label: "Profile" }] }
      : { href: "/admin/profile", label: "Profile", icon: "users", sub: [{ href: "/admin/profile", label: "Profile" }] },
  );
  if (can(role, "manage_options")) {
    menu.push({
      href: "/admin/tools",
      label: "Tools",
      icon: "tools",
      sub: [
        { href: "/admin/tools/redirects", label: "Redirections" },
        { href: "/admin/tools/import", label: "Import" },
        { href: "/admin/tools/export", label: "Export" },
      ],
    });
    menu.push({
      href: "/admin/settings",
      label: "Settings",
      icon: "settings",
      sub: [
        { href: "/admin/settings", label: "General" },
        { href: "/admin/settings/reading", label: "Reading" },
        { href: "/admin/settings/discussion", label: "Discussion" },
      ],
    });
  }

  return (
    <AdminChrome
      menu={menu}
      user={{ name: session.user.name, email: session.user.email, roleLabel: roleLabels[role] }}
      siteName={siteName}
      pendingComments={can(role, "moderate_comments") ? pending : 0}
      canWrite={{ post: can(role, "edit_posts"), media: can(role, "upload_files"), page: can(role, "edit_pages"), user: can(role, "edit_users") }}
    >
      {children}
    </AdminChrome>
  );
}
