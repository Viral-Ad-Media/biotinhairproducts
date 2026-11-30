import Link from "next/link";
import { categoryName, categoryStyle } from "./category-style";

export function CategoryChip({ slug, link = true, className = "" }: { slug: string; link?: boolean; className?: string }) {
  const s = categoryStyle(slug);
  const cls = `inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ring-1 ring-inset ${s.chip} ${className}`;
  const body = (
    <>
      <span className={`size-1.5 rounded-full ${s.dot}`} aria-hidden />
      {categoryName(slug)}
    </>
  );
  return link ? (
    <Link href={`/category/${slug}`} className={`${cls} relative z-10 hover:brightness-95`}>
      {body}
    </Link>
  ) : (
    <span className={cls}>{body}</span>
  );
}
