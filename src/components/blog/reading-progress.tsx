"use client";

import { useEffect, useState } from "react";

/** Thin bar under the header that fills as the reader scrolls through the article. */
export function ReadingProgress({ targetId }: { targetId: string }) {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    const onScroll = () => {
      const el = document.getElementById(targetId);
      if (!el) return;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight * 0.6;
      setPct(Math.max(0, Math.min(1, total > 0 ? -r.top / total : 1)));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [targetId]);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-30 h-1" aria-hidden>
      <div className="h-full origin-left bg-gradient-to-r from-brand-500 via-fuchsia-500 to-amber-400" style={{ transform: `scaleX(${pct})` }} />
    </div>
  );
}
