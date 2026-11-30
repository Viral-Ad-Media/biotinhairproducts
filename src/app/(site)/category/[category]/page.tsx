import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BlogHero, CategoryNav, SectionHeading, TopicTiles } from "@/components/blog/blog-sections";
import { PostGrid } from "@/components/post-card";
import { categories, isCategory } from "@/lib/categories";
import { getPublishedPosts } from "@/lib/posts";

export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(categories).map((category) => ({ category }));
}

export async function generateMetadata({ params }: PageProps<"/category/[category]">): Promise<Metadata> {
  const { category } = await params;
  if (!isCategory(category)) return {};
  return { title: categories[category].name, description: categories[category].description, alternates: { canonical: `/category/${category}` } };
}

export default async function CategoryPage({ params }: PageProps<"/category/[category]">) {
  const { category } = await params;
  if (!isCategory(category)) notFound();
  const all = await getPublishedPosts();
  const posts = all.filter((p) => p.category === category);
  const [featured, ...rest] = posts;
  const picks = rest.slice(0, 3);
  const more = rest.slice(3);
  const c = categories[category];

  return (
    <>
      <BlogHero eyebrow={`${posts.length} ${posts.length === 1 ? "article" : "articles"}`} title={c.name} intro={c.description} featured={featured} picks={picks} picksTitle={`More in ${c.name}`} />

      <div className="z-10 md:sticky md:top-[57px] border-b border-black/5 bg-white/85 py-3 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4">
          <CategoryNav posts={all} active={category} />
        </div>
      </div>

      {posts.length === 0 && <p className="mx-auto max-w-6xl px-4 pt-16 text-muted">No articles here yet.</p>}

      {more.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-16">
          <SectionHeading eyebrow={c.name} title={`All ${c.name.toLowerCase()}`} />
          <PostGrid posts={more} />
        </section>
      )}

      <TopicTiles posts={all} />
    </>
  );
}
