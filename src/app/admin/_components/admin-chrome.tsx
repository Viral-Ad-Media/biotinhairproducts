"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { authClient } from "@/lib/auth-client";
import { Icon, type IconName } from "./icons";

// The collapsed-menu setting lives in localStorage, like WordPress's user setting.
const FOLD_KEY = "wp-admin-folded";
const FOLD_EVENT = "wp-admin-fold";
const readFold = () => {
  try {
    return localStorage.getItem(FOLD_KEY) === "1";
  } catch {
    return false;
  }
};
const subscribeFold = (cb: () => void) => {
  window.addEventListener(FOLD_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(FOLD_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};

export type MenuEntry = { href: string; label: string; icon: IconName; badge?: number; sub?: { href: string; label: string }[] };

function isCurrent(pathname: string, entry: MenuEntry) {
  if (entry.href === "/admin") return pathname === "/admin";
  const prefixes = [entry.href, ...(entry.sub ?? []).map((s) => s.href)];
  return prefixes.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

export function AdminChrome({
  menu,
  user,
  siteName,
  pendingComments,
  canWrite,
  children,
}: {
  menu: MenuEntry[];
  user: { name: string; email: string; roleLabel: string };
  siteName: string;
  pendingComments: number;
  canWrite: { post: boolean; media: boolean; page: boolean; user: boolean };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const folded = useSyncExternalStore(subscribeFold, readFold, () => false);
  const [mobileOpen, setMobileOpen] = useState(false);
  // Close the mobile menu after navigating.
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setMobileOpen(false);
  }

  const toggleFold = () => {
    try {
      localStorage.setItem(FOLD_KEY, folded ? "0" : "1");
    } catch {}
    window.dispatchEvent(new Event(FOLD_EVENT));
  };
  const signOut = async () => {
    await authClient.signOut();
    router.replace("/admin/login?loggedout=true");
    router.refresh();
  };
  const initials = (user.name || user.email).slice(0, 1).toUpperCase();

  return (
    <div className={`wp-admin ${folded ? "folded" : ""} ${mobileOpen ? "menu-open" : ""}`}>
      <div id="wpadminbar" role="navigation" aria-label="Toolbar">
        <div className="ab-group">
          <button className="ab-item menu-toggle" onClick={() => setMobileOpen((o) => !o)} aria-label="Menu">
            <Icon name="menu" />
          </button>
          <div className="ab-item hide-mobile" tabIndex={0}>
            <Icon name="wordpress" />
            <div className="ab-sub">
              <Link href="/admin">Dashboard</Link>
              <Link href="/admin/profile">Profile</Link>
            </div>
          </div>
          <div className="ab-item" tabIndex={0}>
            <Icon name="home" />
            <Link href="/" target="_blank" className="hide-mobile">{siteName}</Link>
            <div className="ab-sub">
              <Link href="/" target="_blank">Visit Site</Link>
            </div>
          </div>
          <Link href="/admin/comments?comment_status=pending" className="ab-item" title={`${pendingComments} comments awaiting moderation`}>
            <Icon name="comments" />
            <span className="ab-bubble" style={{ background: pendingComments ? undefined : "#50575e" }}>{pendingComments}</span>
          </Link>
          {(canWrite.post || canWrite.media || canWrite.page || canWrite.user) && (
            <div className="ab-item" tabIndex={0}>
              <Icon name="plus" />
              <span className="hide-mobile">New</span>
              <div className="ab-sub">
                {canWrite.post && <Link href="/admin/posts/new">Post</Link>}
                {canWrite.media && <Link href="/admin/media/new">Media</Link>}
                {canWrite.page && <Link href="/admin/pages/new">Page</Link>}
                {canWrite.page && <Link href="/admin/products/new">Affiliate Product</Link>}
                {canWrite.user && <Link href="/admin/users/new">User</Link>}
              </div>
            </div>
          )}
        </div>
        <div className="ab-group ab-right">
          <div className="ab-item" tabIndex={0}>
            <span className="hide-mobile">Howdy, {user.name || user.email}</span>
            <span className="avatar">{initials}</span>
            <div className="ab-sub">
              <span style={{ display: "block", padding: "4px 12px", color: "#f0f0f1", lineHeight: 1.4 }}>
                {user.name}
                <br />
                <small style={{ color: "#a7aaad" }}>{user.roleLabel}</small>
              </span>
              <Link href="/admin/profile">Edit Profile</Link>
              <button onClick={signOut}>Log Out</button>
            </div>
          </div>
        </div>
      </div>

      <div id="adminmenuback" />
      <div id="adminmenuwrap">
        <ul id="adminmenu">
          {menu.map((entry) => {
            const current = isCurrent(pathname, entry);
            return (
              <li key={entry.href} className={current ? "current" : ""}>
                <Link href={entry.href}>
                  <Icon name={entry.icon} />
                  <span className="wp-menu-name">
                    {entry.label}
                    {!!entry.badge && <span className="awaiting-mod">{entry.badge}</span>}
                  </span>
                </Link>
                {entry.sub && (
                  <ul className="wp-submenu">
                    {entry.sub.map((s) => (
                      <li key={s.href} className={current && pathname === s.href ? "current" : ""}>
                        <Link href={s.href}>{s.label}</Link>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
          <li>
            <button id="collapse-menu" onClick={toggleFold} aria-expanded={!folded}>
              <Icon name="collapse" />
              <span className="collapse-label">Collapse Menu</span>
            </button>
          </li>
        </ul>
      </div>

      <div id="wpcontent">
        <div id="wpbody-content">{children}</div>
      </div>
      <div id="wpfooter">
        <span>Thank you for creating with WordPress-style admin.</span>
        <span>Next.js edition</span>
      </div>
    </div>
  );
}
