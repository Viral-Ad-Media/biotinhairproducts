"use client";

import { useEffect, useState } from "react";
import type { TocItem } from "./content-blocks";

function useActiveHeading(idList: string[]) {
  const [active, setActive] = useState<string | null>(null);
  const key = idList.join("|");
  useEffect(() => {
    const ids = key ? key.split("|") : [];
    if (!ids.length) return;
    const onScroll = () => {
      let current: string | null = null;
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top < 140) current = id;
      }
      setActive(current ?? ids[0]);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [key]);
  return active;
}

function TocList({ items, active, onPick }: { items: TocItem[]; active: string | null; onPick?: () => void }) {
  let n = 0;
  return (
    <ol className="space-y-0.5 text-sm">
      {items.map((item) => {
        const isActive = item.id === active;
        if (item.level === 2) n++;
        return (
          <li key={item.id}>
            <a
              href={`#${item.id}`}
              onClick={onPick}
              aria-current={isActive ? "location" : undefined}
              className={`flex gap-2.5 rounded-lg border-l-2 py-1.5 pr-2 leading-snug transition ${item.level === 3 ? "pl-8 text-[13px]" : "pl-3"} ${
                isActive ? "border-brand-500 bg-brand-50 font-semibold text-brand-700" : "border-transparent text-ink-soft hover:bg-black/[0.03] hover:text-brand-600"
              }`}
            >
              {item.level === 2 && <span className={`w-4 shrink-0 tabular-nums ${isActive ? "text-brand-500" : "text-muted"}`}>{n}</span>}
              <span>{item.text}</span>
            </a>
          </li>
        );
      })}
    </ol>
  );
}

/** Sticky sidebar table of contents that highlights the section being read. */
export function TableOfContents({ items }: { items: TocItem[] }) {
  const active = useActiveHeading(items.map((i) => i.id));
  if (!items.length) return null;
  return (
    <nav aria-label="Table of contents" className="rounded-3xl border border-black/5 bg-white p-5 shadow-sm">
      <p className="mb-3 flex items-center gap-2 px-3 text-xs font-bold uppercase tracking-widest text-ink">
        <span className="grid size-6 place-items-center rounded-full bg-brand-500 text-[11px] text-white" aria-hidden>≡</span>
        In this article
      </p>
      <TocList items={items} active={active} />
    </nav>
  );
}

/** Collapsible table of contents for phones and tablets, shown above the article. */
export function MobileTableOfContents({ items }: { items: TocItem[] }) {
  const [open, setOpen] = useState(false);
  const active = useActiveHeading(items.map((i) => i.id));
  if (!items.length) return null;
  return (
    <nav aria-label="Table of contents" className="mb-10 overflow-hidden rounded-2xl border border-brand-100 bg-brand-50/60 lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-bold uppercase tracking-widest text-ink"
      >
        <span className="flex items-center gap-2">
          <span className="grid size-6 place-items-center rounded-full bg-brand-500 text-[11px] text-white" aria-hidden>≡</span>
          In this article · {items.filter((i) => i.level === 2).length} sections
        </span>
        <span aria-hidden className={`text-brand-600 transition ${open ? "rotate-180" : ""}`}>▾</span>
      </button>
      {open && (
        <div className="border-t border-brand-100 bg-white px-3 py-3">
          <TocList items={items} active={active} onPick={() => setOpen(false)} />
        </div>
      )}
    </nav>
  );
}
