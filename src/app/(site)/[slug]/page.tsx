import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleBody } from "@/components/blog/article-body";
import { CategoryChip } from "@/components/blog/category-chip";
import { CoverImage } from "@/components/blog/cover-image";
import { categoryName } from "@/components/blog/category-style";
import { extractToc, hasAffiliateContent, parseContent } from "@/components/blog/content-blocks";
import { longDate } from "@/components/blog/format";
import { ReadingProgress } from "@/components/blog/reading-progress";
import { MobileTableOfContents, TableOfContents } from "@/components/blog/table-of-contents";
import { Comments } from "@/components/comments";
import { PostGrid, PostListItem } from "@/components/post-card";
import { WidgetList } from "@/components/widget-area";
import { getOptions } from "@/lib/options";
import { getPublishedPage, type PageRow } from "@/lib/pages";
import { getPost, getPublishedPosts, readingMinutes, type Post } from "@/lib/posts";
import { getProductsMap } from "@/lib/products";
import { site } from "@/lib/site";
import { getWidgets } from "@/lib/site-options";

export const revalidate = 86400;

/** Fields the admin panel adds to posts. Read as optional so this page works with or without them. */
type PostExtras = {
  showToc?: boolean | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  coverImageAlt?: string | null;
  tags?: string[] | null;
};
const extras = (post: Post) => post as Post & PostExtras;

export async function generateStaticParams() {
  return (await getPublishedPosts()).map((p) => ({ slug: p.slug }));
}

/** Rank Math's "Single post title" template from SEO → Titles & Meta. */
async function seoTitleFor(title: string, seoTitle: string | null | undefined, category?: string) {
  if (seoTitle) return seoTitle;
  const o = await getOptions();
  return o.seo_title_template.replace(/%title%/g, title).replace(/%sitename%/g, o.blogname).replace(/%category%/g, category ? categoryName(category) : "").replace(/\s*\|\s*$/, "").trim();
}

export async function generateMetadata({ params }: PageProps<"/[slug]">): Promise<Metadata> {
  const slug = (await params).slug;
  const post = await getPost(slug);
  if (!post) {
    const page = await getPublishedPage(slug);
    if (!page) return {};
    const description = page.seoDescription || page.content.replace(/[#*_>\[\]()!`]/g, "").replace(/\s+/g, " ").slice(0, 155);
    return { title: { absolute: await seoTitleFor(page.title, page.seoTitle) }, description, alternates: { canonical: `/${page.slug}` } };
  }
  const x = extras(post);
  const title = await seoTitleFor(post.title, x.seoTitle, post.category);
  const description = x.seoDescription || post.excerpt;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: `/${post.slug}` },
    openGraph: {
      type: "article",
      title,
      description,
      publishedTime: post.publishedAt.toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
      // Without a cover, fall back to the site-wide share image (a page-level openGraph replaces the root one).
      images: post.coverImage ? [post.coverImage] : [{ url: "/opengraph-image.jpg", width: 1200, height: 630, alt: site.name }],
      tags: x.tags ?? undefined,
    },
  };
}

export default async function PostPage({ params }: PageProps<"/[slug]">) {
  const slug = (await params).slug;
  const post = await getPost(slug);
  if (!post) {
    const page = await getPublishedPage(slug);
    if (!page) notFound();
    return <StaticPage page={page} />;
  }
  const x = extras(post);

  const [sameCategory, latest] = await Promise.all([
    getPublishedPosts({ category: post.category, limit: 7 }),
    getPublishedPosts({ limit: 8 }),
  ]);
  const others = sameCategory.filter((p) => p.slug !== post.slug);
  const related = [...others, ...latest.filter((p) => p.slug !== post.slug && p.category !== post.category)].slice(0, 3);
  const sidebarPicks = others.slice(0, 3);

  // Affiliate products for [product id="..."] shortcodes, from Affiliate Products in the admin.
  const [products, afterPost] = await Promise.all([getProductsMap(), getWidgets("after-post")]);

  const blocks = parseContent(post.content);
  const toc = x.showToc === false ? [] : extractToc(blocks);
  const showDisclosure = hasAffiliateContent(blocks);
  const shareUrl = encodeURIComponent(`${site.url}/${post.slug}`);
  const shareText = encodeURIComponent(post.title);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: x.seoDescription || post.excerpt,
    image: post.coverImage ? [`${site.url}${post.coverImage}`] : undefined,
    datePublished: post.publishedAt.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    publisher: { "@type": "Organization", name: site.name },
    mainEntityOfPage: `${site.url}/${post.slug}`,
  };

  return (
    <article>
      <ReadingProgress targetId="article-body" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      {/* Header */}
      <header className="relative overflow-hidden bg-gradient-to-b from-brand-50 via-brand-50/40 to-white">
        <div aria-hidden className="absolute -right-32 -top-32 size-96 rounded-full bg-brand-500/10 blur-3xl" />
        <div aria-hidden className="absolute -left-24 top-24 size-72 rounded-full bg-amber-300/20 blur-3xl" />
        <div className="relative mx-auto max-w-4xl px-4 pb-10 pt-8 text-center sm:pt-12">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center justify-center gap-2 text-xs font-medium text-muted">
            <Link href="/" className="hover:text-brand-600">Home</Link>
            <span aria-hidden>/</span>
            <Link href="/blog" className="hover:text-brand-600">Blog</Link>
            <span aria-hidden>/</span>
            <Link href={`/category/${post.category}`} className="hover:text-brand-600">{categoryName(post.category)}</Link>
          </nav>
          <div className="mt-6 flex justify-center">
            <CategoryChip slug={post.category} />
          </div>
          <h1 className="mt-4 font-serif text-4xl leading-[1.1] text-ink text-balance sm:text-5xl lg:text-[3.5rem]">{post.title}</h1>
          <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-muted text-pretty sm:text-xl">{post.excerpt}</p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-ink-soft">
            <span className="flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-full bg-ink font-serif text-sm font-bold text-white" aria-hidden>B</span>
              <span className="font-semibold">{site.name} team</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span aria-hidden>🗓</span> Updated <time dateTime={post.updatedAt.toISOString()}>{longDate(post.updatedAt)}</time>
            </span>
            <span className="flex items-center gap-1.5">
              <span aria-hidden>⏱</span> {readingMinutes(post.content)} min read
            </span>
          </div>
        </div>
        {post.coverImage && (
          <div className="relative mx-auto max-w-5xl px-4">
            <div className="relative aspect-[16/9] overflow-hidden rounded-[2rem] bg-brand-50 shadow-2xl shadow-brand-700/15 ring-1 ring-black/5 sm:aspect-[21/9]">
              <CoverImage src={post.coverImage} alt={x.coverImageAlt ?? ""} sizes="(min-width: 1024px) 1024px, 100vw" priority zoom={false} />
            </div>
          </div>
        )}
      </header>

      {/* Body */}
      <div className="mx-auto mt-12 grid max-w-6xl gap-12 px-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          {showDisclosure && (
            <p className="mb-8 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-900">
              <span aria-hidden>ⓘ</span>
              <span>
                This article contains affiliate links. If you buy through them we may earn a commission, at no extra cost to you.
              </span>
            </p>
          )}
          <MobileTableOfContents items={toc} />
          <div id="article-body" className="mx-auto max-w-[44rem]">
            <ArticleBody content={post.content} products={products} />

            {!!x.tags?.length && (
              <div className="mt-12 flex flex-wrap items-center gap-2">
                <span className="mr-1 text-xs font-bold uppercase tracking-widest text-muted">Tags</span>
                {x.tags.map((t) => (
                  <span key={t} className="rounded-full bg-black/[0.04] px-3 py-1 text-sm text-ink-soft">#{t}</span>
                ))}
              </div>
            )}

            <div className="mt-12 flex flex-col gap-4 rounded-3xl bg-ink p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8">
              <div>
                <p className="font-serif text-xl">Found this useful?</p>
                <p className="mt-1 text-sm text-white/70">Share it with someone working on their hair goals.</p>
              </div>
              <div className="flex gap-2">
                <a href={`https://pinterest.com/pin/create/button/?url=${shareUrl}&description=${shareText}`} target="_blank" rel="noopener noreferrer" className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold transition hover:bg-brand-500">Pinterest</a>
                <a href={`https://www.facebook.com/sharer/sharer.php?u=${shareUrl}`} target="_blank" rel="noopener noreferrer" className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold transition hover:bg-brand-500">Facebook</a>
                <a href={`https://x.com/intent/post?url=${shareUrl}&text=${shareText}`} target="_blank" rel="noopener noreferrer" className="rounded-full bg-white/10 px-4 py-2 text-sm font-semibold transition hover:bg-brand-500">X</a>
              </div>
            </div>

            <p className="mt-6 rounded-2xl border border-black/5 bg-black/[0.02] p-5 text-sm leading-relaxed text-muted">
              <strong className="text-ink">Health note:</strong> this article is for general information and isn&apos;t medical advice. For hair loss or
              scalp problems, talk to a doctor or dermatologist.
            </p>

            {afterPost.length > 0 && (
              <div className="mt-12">
                <WidgetList widgets={afterPost} />
              </div>
            )}

            <Comments slug={post.slug} />
          </div>
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-6">
            <TableOfContents items={toc} />
            {sidebarPicks.length > 0 && (
              <div className="rounded-3xl bg-gradient-to-br from-ink to-[#3a1027] p-5 text-white">
                <p className="mb-4 text-xs font-bold uppercase tracking-widest text-brand-100">More {categoryName(post.category)}</p>
                <div className="space-y-4">
                  {sidebarPicks.map((p) => (
                    <PostListItem key={p.slug} post={p} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="mt-20 bg-gradient-to-b from-white via-brand-50/60 to-white py-16">
          <div className="mx-auto max-w-6xl px-4">
            <div className="mb-8 flex items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-brand-600">Keep reading</p>
                <h2 className="mt-1 font-serif text-3xl text-ink">You might also like</h2>
              </div>
              <Link href="/blog" className="shrink-0 rounded-full border border-ink/10 px-4 py-2 text-sm font-semibold text-ink hover:border-brand-500 hover:text-brand-600">
                All articles →
              </Link>
            </div>
            <PostGrid posts={related} />
          </div>
        </section>
      )}
    </article>
  );
}

/** A WordPress-style Page (Pages in the admin), served at /<slug> when no post has that slug. */
async function StaticPage({ page }: { page: PageRow }) {
  const products = await getProductsMap();
  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <h1 className="font-serif text-4xl leading-tight text-ink text-balance sm:text-5xl">{page.title}</h1>
      <div className="mt-10">
        <ArticleBody content={page.content} products={products} />
      </div>
    </article>
  );
}
