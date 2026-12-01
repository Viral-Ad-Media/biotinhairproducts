import { getOptions } from "@/lib/options";
import { getFooterWidgets, getMenu } from "@/lib/site-options";
import { WidgetList } from "./widget-area";

export async function SiteFooter() {
  const [opts, columns, menu] = await Promise.all([getOptions(), getFooterWidgets(), getMenu("footer")]);
  const custom = columns.some((c) => c.length);
  return (
    <footer className="mt-20 bg-ink text-white/80">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-3">
        {custom ? (
          columns.map((c, i) => <div key={i}><WidgetList widgets={c} dark /></div>)
        ) : (
          <>
            <div>
              <p className="font-serif text-xl text-white">{opts.blogname}</p>
              <p className="mt-2 text-sm">{opts.blogdescription.replace(/\.?$/, ".")}</p>
            </div>
            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-white">Topics</p>
              <ul className="mt-3 space-y-1.5 text-sm">
                {menu.map((m) => (
                  <li key={m.url + m.label}>
                    <a href={m.url} className="hover:text-brand-500" {...(m.newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{m.label}</a>
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-xs leading-relaxed text-white/60">
              The content on this site is for general information only and isn&apos;t medical advice. If you&apos;re
              worried about hair loss, talk to a doctor or dermatologist.
            </p>
          </>
        )}
      </div>
      <p className="border-t border-white/10 py-4 text-center text-xs text-white/50">
        © {new Date().getFullYear()} {opts.blogname}
      </p>
    </footer>
  );
}
