import type { Metadata } from "next";
import { BlogHero, CategoryNav, RankedReviews, SectionHeading, StartHere, TopicTiles } from "@/components/blog/blog-sections";
import { PostGrid } from "@/components/post-card";
import { getPublishedPosts } from "@/lib/posts";

export const revalidate = 86400;
export const metadata: Metadata = {
  title: "Blog: biotin reviews and hair care guides",
  description: "Every biotin shampoo review and hair care guide on the site, from what biotin can do to where to buy it.",
  alternates: { canonical: "/blog" },
};

const START_HERE = ["does-biotin-shampoo-work", "what-to-look-for-in-a-biotin-shampoo-before-you-buy", "does-biotin-regrow-hair"];

export default async function BlogPage() {
  const posts = await getPublishedPosts();
  const [featured, ...rest] = posts;
  const picks = rest.slice(0, 4);
  const latest = rest.slice(4);
  const reviews = posts.filter((p) => p.category === "reviews");
  const startHere = START_HERE.map((s) => posts.find((p) => p.slug === s)).filter((p) => p !== undefined);

  return (
    <>
      <BlogHero
        eyebrow="The Biotin Hair Journal"
        title={
          <>
            Hair care, <em className="text-brand-500">minus the hype.</em>
          </>
        }
        intro="Honest reviews of biotin shampoos and supplements, plus evidence-based guides on what they can and can't do for your hair."
        featured={featured}
        picks={picks}
      />

      <div className="z-10 md:sticky md:top-[57px] border-b border-black/5 bg-white/85 py-3 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4">
          <CategoryNav posts={posts} active="all" />
        </div>
      </div>

      <RankedReviews posts={reviews} />
      <StartHere posts={startHere} />

      {latest.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-20">
          <SectionHeading eyebrow="Fresh from the blog" title="Latest articles" />
          <PostGrid posts={latest} />
        </section>
      )}

      <TopicTiles posts={posts} />
    </>
  );
}
