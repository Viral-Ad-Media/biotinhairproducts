import Link from "next/link";
import type { Post } from "@/lib/posts";
import { readingMinutes } from "@/lib/posts";
import { CategoryChip } from "@/components/blog/category-chip";
import { shortDate } from "@/components/blog/format";
import { CoverImage } from "@/components/blog/cover-image";

function Meta({ post, className = "" }: { post: Post; className?: string }) {
  return (
    <p className={`flex items-center gap-2 text-xs text-muted ${className}`}>
      <time dateTime={post.updatedAt.toISOString()}>{shortDate(post.updatedAt)}</time>
      <span aria-hidden className="size-1 rounded-full bg-current opacity-50" />
      <span>{readingMinutes(post.content)} min read</span>
    </p>
  );
}

/** Standard card: image on top, category chip, title, excerpt, meta. The whole card is clickable. */
export function PostCard({ post }: { post: Post }) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-3xl border border-black/5 bg-white shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_-18px_rgba(214,26,112,0.35)]">
      <div className="relative aspect-[16/10] overflow-hidden bg-brand-50">
        {post.coverImage && <CoverImage src={post.coverImage} sizes="(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw" />}
      </div>
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <CategoryChip slug={post.category} className="self-start" />
        <h3 className="mt-3 font-serif text-xl leading-snug text-ink">
          <Link href={`/${post.slug}`} className="after:absolute after:inset-0 group-hover:text-brand-600">
            {post.title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{post.excerpt}</p>
        <div className="mt-auto flex items-center justify-between pt-5">
          <Meta post={post} />
          <span aria-hidden className="grid size-8 place-items-center rounded-full bg-brand-50 text-brand-600 transition group-hover:bg-brand-500 group-hover:text-white">
            →
          </span>
        </div>
      </div>
    </article>
  );
}

/** Small horizontal card for sidebars and "editor's picks" lists. */
export function PostListItem({ post, index }: { post: Post; index?: number }) {
  return (
    <article className="group relative flex items-center gap-4">
      {index !== undefined && (
        <span className="w-8 shrink-0 font-serif text-3xl font-bold italic text-brand-500/80">{String(index).padStart(2, "0")}</span>
      )}
      <div className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-brand-50 sm:size-24">
        {post.coverImage && <CoverImage src={post.coverImage} sizes="96px" />}
      </div>
      <div className="min-w-0">
        <CategoryChip slug={post.category} link={false} className="!px-2 !py-0.5 !text-[10px]" />
        <h3 className="mt-1.5 line-clamp-2 font-serif text-base leading-snug text-current">
          <Link href={`/${post.slug}`} className="after:absolute after:inset-0 group-hover:text-brand-500">
            {post.title}
          </Link>
        </h3>
        <Meta post={post} className="mt-1 !text-current opacity-70" />
      </div>
    </article>
  );
}

/** Large lead story: the full cover image on top, the headline on a dark panel below. */
export function FeaturedPostCard({ post, label = "Featured" }: { post: Post; label?: string }) {
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-[2rem] bg-white text-ink shadow-2xl shadow-black/30 ring-1 ring-white/10">
      <div className="relative aspect-[16/8] overflow-hidden bg-brand-50">
        {post.coverImage && <CoverImage src={post.coverImage} priority sizes="(min-width: 1024px) 720px, 100vw" />}
        <span className="absolute left-5 top-5 rounded-full bg-brand-500 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white shadow-lg">{label}</span>
      </div>
      <div className="flex flex-1 flex-col p-6 sm:p-8">
        <CategoryChip slug={post.category} className="self-start" />
        <h2 className="mt-3 font-serif text-2xl leading-tight text-balance sm:text-3xl">
          <Link href={`/${post.slug}`} className="after:absolute after:inset-0 group-hover:text-brand-600">
            {post.title}
          </Link>
        </h2>
        <p className="mt-3 line-clamp-2 text-muted sm:text-lg">{post.excerpt}</p>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white transition group-hover:bg-brand-500">
            Read the article <span aria-hidden>→</span>
          </span>
          <Meta post={post} />
        </div>
      </div>
    </article>
  );
}

export function PostGrid({ posts }: { posts: Post[] }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((p) => (
        <PostCard key={p.slug} post={p} />
      ))}
    </div>
  );
}
