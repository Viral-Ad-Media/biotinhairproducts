import Link from "next/link";
import { redirect } from "next/navigation";
import { getUserSession } from "@/lib/auth";
import { can, type Capability } from "@/lib/roles";
import { scoreColor } from "@/lib/seo/analyze";

/** For admin pages: the session, or a redirect to the dashboard if the role lacks the capability. */
export async function pageGuard(cap: Capability) {
  const s = await getUserSession();
  if (!s) redirect("/admin/login");
  if (!can(s.user.role, cap)) redirect("/admin?denied=1");
  return s;
}

export function Notice({ type = "success", children }: { type?: "success" | "error" | "warning" | "info"; children: React.ReactNode }) {
  return (
    <div className={`notice notice-${type}`}>
      <p>{children}</p>
    </div>
  );
}

export function ScoreBadge({ score }: { score: number | null | undefined }) {
  if (score == null) return <span className="rank-math-score none">N/A</span>;
  return <span className={`rank-math-score ${scoreColor(score)}`}>{score} / 100</span>;
}

export function PageHeader({ title, action }: { title: string; action?: { href: string; label: string } }) {
  return (
    <>
      <h1 className="wp-heading-inline">{title}</h1>
      {action && (
        <Link href={action.href} className="page-title-action">
          {action.label}
        </Link>
      )}
      <hr className="wp-header-end" />
    </>
  );
}

export type StatusLink = { key: string; label: string; count: number };

export function StatusLinks({ base, param, links, current }: { base: string; param: string; links: StatusLink[]; current: string }) {
  return (
    <ul className="subsubsub">
      {links.map((l) => (
        <li key={l.key}>
          <Link href={l.key === "all" ? base : `${base}?${param}=${l.key}`} className={current === l.key ? "current" : ""}>
            {l.label} <span className="count">({l.count})</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Pagination({ total, page, perPage, href }: { total: number; page: number; perPage: number; href: (p: number) => string }) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  return (
    <div className="tablenav-pages">
      <span className="displaying-num">{total} item{total === 1 ? "" : "s"}</span>
      {pages > 1 && (
        <>
          {page > 1 ? <Link className="button" href={href(1)}>«</Link> : <span className="button" aria-disabled>«</span>}
          {page > 1 ? <Link className="button" href={href(page - 1)}>‹</Link> : <span className="button" aria-disabled>‹</span>}
          <span>
            {page} of {pages}
          </span>
          {page < pages ? <Link className="button" href={href(page + 1)}>›</Link> : <span className="button" aria-disabled>›</span>}
          {page < pages ? <Link className="button" href={href(pages)}>»</Link> : <span className="button" aria-disabled>»</span>}
        </>
      )}
    </div>
  );
}

export const fmtDate = (d: Date) => d.toLocaleDateString("en-US", { year: "numeric", month: "2-digit", day: "2-digit" }).replace(/(\d+)\/(\d+)\/(\d+)/, "$3/$1/$2");
export const fmtDateTime = (d: Date) => `${fmtDate(d)} at ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;

/** Builds a URL with the given search params merged in (undefined removes a param). */
export function withParams(base: string, current: Record<string, string | undefined>, changes: Record<string, string | number | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...current, ...changes })) if (v !== undefined && v !== "") p.set(k, String(v));
  const q = p.toString();
  return q ? `${base}?${q}` : base;
}
