import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { countRedirectHit, getRedirectRules } from "@/lib/redirects";

/** Applies the redirects managed in Tools → Redirections. */
export async function proxy(request: NextRequest, event: NextFetchEvent) {
  const path = request.nextUrl.pathname.replace(/\/+$/, "") || "/";
  const rules = await getRedirectRules();
  const rule = rules.get(path.toLowerCase());
  if (!rule) return NextResponse.next();
  event.waitUntil(countRedirectHit(rule.id).catch(() => {}));
  if (rule.type === 410) return new NextResponse("This page has been removed.", { status: 410, headers: { "content-type": "text/plain; charset=utf-8", "x-robots-tag": "noindex" } });
  const to = new URL(rule.destination, request.url);
  if (!/^https?:\/\//i.test(rule.destination)) to.search = to.search || request.nextUrl.search;
  return NextResponse.redirect(to, rule.type as 301 | 302 | 307 | 308);
}

export const config = {
  // Skip Next.js internals, the admin, APIs, uploaded media and files with an extension.
  matcher: ["/((?!_next/|admin|api/|media/|favicon|.*\\.[a-zA-Z0-9]+$).*)"],
};
