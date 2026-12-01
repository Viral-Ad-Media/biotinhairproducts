import Link from "next/link";
import { categories } from "@/lib/categories";
import type { Post } from "@/lib/posts";
import { FeaturedPostCard, PostListItem } from "@/components/post-card";
import { categoryStyle } from "./category-style";
import { CoverImage } from "./cover-image";

/** Pill navigation across categories with article counts. `active` is a category slug or "all". */
export function CategoryNav({ posts, active }: { posts: Post[]; active: string }) {
  const counts = posts.reduce<Record<string, number>>((acc, p) => ((acc[p.category] = (acc[p.category] ?? 0) + 1), acc), {});
  const pill = (isActive: boolean) =>
    `flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold transition ${
      isActive ? "bg-ink text-white shadow-lg shadow-ink/20" : "bg-white text-ink-soft ring-1 ring-black/10 hover:ring-brand-500 hover:text-brand-600"
    }`;
  return (
    <nav aria-label="Blog categories" className="-mx-4 overflow-x-auto px-4 pb-1">
      <ul className="flex gap-2">
        <li>
          <Link href="/blog" className={pill(active === "all")} aria-current={active === "all" ? "page" : undefined}>
            All articles
            <span className={`rounded-full px-1.5 text-xs ${active === "all" ? "bg-white/20" : "bg-black/5"}`}>{posts.length}</span>
          </Link>
        </li>
        {Object.entries(categories).map(([slug, c]) => (
          <li key={slug}>
            <Link href={`/category/${slug}`} className={pill(active === slug)} aria-current={active === slug ? "page" : undefined}>
              <span className={`size-2 rounded-full ${categoryStyle(slug).dot}`} aria-hidden />
              {c.name}
              {counts[slug] !== undefined && (
                <span className={`rounded-full px-1.5 text-xs ${active === slug ? "bg-white/20" : "bg-black/5"}`}>{counts[slug]}</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Dark masthead with the lead story and a numbered "editor's picks" list beside it. */
export function BlogHero({
  eyebrow,
  title,
  intro,
  featured,
  picks,
  picksTitle = "Editor's picks",
}: {
  eyebrow: string;
  title: React.ReactNode;
  intro: string;
  featured?: Post;
  picks: Post[];
  picksTitle?: string;
}) {
  return (
    <section className="relative isolate overflow-hidden bg-[#1b0d14] text-white">
      <div aria-hidden className="absolute -left-40 -top-40 -z-10 size-[32rem] rounded-full bg-brand-500/30 blur-3xl" />
      <div aria-hidden className="absolute -bottom-40 right-0 -z-10 size-[28rem] rounded-full bg-amber-400/15 blur-3xl" />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 opacity-[0.07] [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:22px_22px]"
      />
      <div className="mx-auto max-w-6xl px-4 pb-14 pt-12 sm:pt-16">
        <div className="max-w-3xl">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold uppercase tracking-[0.2em] text-brand-100 ring-1 ring-white/15">
            <span className="size-1.5 animate-pulse rounded-full bg-brand-500" aria-hidden /> {eyebrow}
          </p>
          <h1 className="mt-5 font-serif text-4xl leading-[1.05] text-balance sm:text-6xl">{title}</h1>
          <p className="mt-4 max-w-2xl text-lg text-white/70">{intro}</p>
        </div>

        {featured && (
          <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <FeaturedPostCard post={featured} label="Latest" />
            {picks.length > 0 && (
              <div className="rounded-[2rem] bg-white/[0.06] p-6 ring-1 ring-white/10 backdrop-blur sm:p-7">
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-100">{picksTitle}</p>
                <div className="mt-5 divide-y divide-white/10">
                  {picks.map((p, i) => (
                    <div key={p.slug} className="py-4 first:pt-0 last:pb-0">
                      <PostListItem post={p} index={i + 1} />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

/** Horizontal ranked strip of reviews. */
export function RankedReviews({ posts }: { posts: Post[] }) {
  if (!posts.length) return null;
  return (
    <section className="mx-auto max-w-6xl px-4 pt-16">
      <SectionHeading eyebrow="Product reviews" title="Biotin shampoos we've reviewed" href="/category/reviews" linkLabel="All reviews" />
      <ol className="-mx-4 flex snap-x gap-5 overflow-x-auto px-4 pb-6 [scrollbar-width:thin]">
        {posts.map((p, i) => (
          <li key={p.slug} className="group relative flex w-72 shrink-0 snap-start flex-col overflow-hidden rounded-3xl bg-white ring-1 ring-black/5 transition hover:-translate-y-1 hover:shadow-xl hover:shadow-brand-500/15">
            <div className="relative aspect-[16/9] overflow-hidden bg-brand-50">
              {p.coverImage && <CoverImage src={p.coverImage} sizes="288px" />}
            </div>
            <div className="flex flex-1 items-start gap-3 p-5">
              <span className="font-serif text-4xl font-bold italic leading-none text-brand-500">{i + 1}</span>
              <span className="font-serif text-lg leading-snug text-ink group-hover:text-brand-600">
                <Link href={`/${p.slug}`} className="after:absolute after:inset-0">
                  {p.title.replace(/^Review:\s*/i, "")}
                </Link>
              </span>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Pink "start here" band highlighting the key evergreen guides. */
export function StartHere({ posts }: { posts: Post[] }) {
  if (!posts.length) return null;
  return (
    <section className="mx-auto mt-16 max-w-6xl px-4">
      <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-brand-500 via-brand-600 to-[#8a1048] p-6 text-white sm:p-10">
        <div aria-hidden className="absolute -right-20 -top-20 size-72 rounded-full bg-white/10" />
        <div aria-hidden className="absolute -bottom-24 right-40 size-56 rounded-full bg-amber-300/20" />
        <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/80">New to biotin?</p>
            <h2 className="mt-2 font-serif text-4xl leading-tight">Start here</h2>
            <p className="mt-3 text-white/80">Three guides that answer the questions we hear most, in the order we&apos;d read them.</p>
          </div>
          <ol className="grid gap-4 sm:grid-cols-3">
            {posts.map((p, i) => (
              <li key={p.slug} className="group relative flex flex-col rounded-3xl bg-white p-5 text-ink shadow-xl shadow-black/10 transition hover:-translate-y-1">
                <span className="grid size-9 place-items-center rounded-full bg-brand-500 font-bold text-white">{i + 1}</span>
                <h3 className="mt-4 font-serif text-lg leading-snug">
                  <Link href={`/${p.slug}`} className="after:absolute after:inset-0 group-hover:text-brand-600">
                    {p.title}
                  </Link>
                </h3>
                <span className="mt-auto pt-4 text-sm font-semibold text-brand-600">Read guide →</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

/** Category tiles with a cover image, description and count. */
export function TopicTiles({ posts }: { posts: Post[] }) {
  return (
    <section className="mx-auto max-w-6xl px-4 pt-20">
      <SectionHeading eyebrow="Browse by topic" title="Find what you're looking for" />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {Object.entries(categories).map(([slug, c]) => {
          const inCat = posts.filter((p) => p.category === slug);
          const s = categoryStyle(slug);
          return (
            <Link key={slug} href={`/category/${slug}`} className="group relative isolate flex min-h-56 flex-col justify-end overflow-hidden rounded-3xl p-5 text-white">
              <div className={`absolute inset-0 -z-10 bg-gradient-to-br ${s.tile} transition duration-500 group-hover:scale-105`} />
              <span aria-hidden className="absolute -right-6 -top-10 -z-10 font-serif text-[10rem] leading-none text-white/15 transition duration-500 group-hover:rotate-12">{s.icon}</span>
              <span className="absolute bottom-5 right-5 grid size-9 place-items-center rounded-full bg-white/20 transition group-hover:bg-white group-hover:text-ink" aria-hidden>→</span>
              <p className="text-xs font-bold uppercase tracking-widest text-white/80">{inCat.length} articles</p>
              <p className="mt-1 font-serif text-2xl">{c.name}</p>
              <p className="mt-1 pr-10 text-sm text-white/85">{c.description}</p>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

export function SectionHeading({ eyebrow, title, href, linkLabel }: { eyebrow: string; title: string; href?: string; linkLabel?: string }) {
  return (
    <div className="mb-8 flex items-end justify-between gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600">{eyebrow}</p>
        <h2 className="mt-1 font-serif text-3xl text-ink sm:text-4xl">{title}</h2>
      </div>
      {href && (
        <Link href={href} className="shrink-0 rounded-full border border-ink/10 px-4 py-2 text-sm font-semibold text-ink transition hover:border-brand-500 hover:text-brand-600">
          {linkLabel ?? "See all"} →
        </Link>
      )}
    </div>
  );
}
