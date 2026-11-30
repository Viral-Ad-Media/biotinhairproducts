import Link from "next/link";
import { site } from "@/lib/site";

/** The wp-login.php frame: logo, a white card and the links under it. */
export function LoginShell({ children, nav }: { children: React.ReactNode; nav?: React.ReactNode }) {
  return (
    <div className="wp-login" style={{ minHeight: "100vh", background: "#f0f0f1" }}>
      <div id="login">
        <h1>
          <Link href="/" title={site.name}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt={site.name} style={{ maxWidth: 200, maxHeight: 84, objectFit: "contain" }} />
          </Link>
        </h1>
        {children}
        {nav && <p id="nav">{nav}</p>}
        <p id="backtoblog"><Link href="/">← Go to {site.name}</Link></p>
      </div>
    </div>
  );
}
