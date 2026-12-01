/** WordPress's five roles and the capabilities this admin checks. "admin" is Better Auth's name for Administrator. */
export const roles = ["admin", "editor", "author", "contributor", "subscriber"] as const;
export type Role = (typeof roles)[number];

export const roleLabels: Record<Role, string> = {
  admin: "Administrator",
  editor: "Editor",
  author: "Author",
  contributor: "Contributor",
  subscriber: "Subscriber",
};

export type Capability =
  | "read" // reach the dashboard and own profile
  | "edit_posts" // write own posts (contributors save as draft / pending only)
  | "publish_posts" // publish own posts
  | "edit_others_posts" // edit and publish anyone's posts, manage categories and tags
  | "upload_files"
  | "edit_pages"
  | "moderate_comments"
  | "manage_products" // affiliate products
  | "manage_options" // settings, appearance (menus, widgets), redirects, import/export
  | "list_users"
  | "edit_users";

const caps: Record<Role, Capability[]> = {
  admin: [
    "read", "edit_posts", "publish_posts", "edit_others_posts", "upload_files", "edit_pages",
    "moderate_comments", "manage_products", "manage_options", "list_users", "edit_users",
  ],
  editor: ["read", "edit_posts", "publish_posts", "edit_others_posts", "upload_files", "edit_pages", "moderate_comments", "manage_products"],
  author: ["read", "edit_posts", "publish_posts", "upload_files"],
  contributor: ["read", "edit_posts"],
  subscriber: ["read"],
};

export const isRole = (r: unknown): r is Role => typeof r === "string" && (roles as readonly string[]).includes(r);
export const can = (role: Role, cap: Capability) => caps[role].includes(cap);
