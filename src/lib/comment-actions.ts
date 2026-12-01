"use server";

import { and, eq, gt, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { db, schema } from "@/db";
import { getOptions } from "@/lib/options";

export type CommentState = { error?: string; message?: string };

/** Public comment form on posts. New comments wait for approval unless moderation is turned off. */
export async function submitComment(slug: string, _prev: CommentState, form: FormData): Promise<CommentState> {
  if (!db) return { error: "Comments are unavailable." };
  const opts = await getOptions();
  if (!opts.comments_open) return { error: "Comments are closed." };
  if (String(form.get("website") ?? "")) return { message: "Thanks! Your comment is awaiting moderation." }; // honeypot
  const name = String(form.get("author") ?? "").trim().slice(0, 80);
  const email = String(form.get("email") ?? "").trim().slice(0, 160);
  const content = String(form.get("comment") ?? "").trim().slice(0, 5000);
  if (!content) return { error: "Please type your comment." };
  if (opts.comment_require_name_email && (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) return { error: "Please fill in your name and a valid email." };
  const [post] = await db.select({ slug: schema.post.slug }).from(schema.post).where(and(eq(schema.post.slug, slug), eq(schema.post.status, "published"))).limit(1);
  if (!post) return { error: "This post isn't open for comments." };
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || null;
  // Simple flood control: 3 comments a minute per IP.
  if (ip) {
    const [{ n }] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(schema.comment)
      .where(and(eq(schema.comment.ip, ip), gt(schema.comment.createdAt, new Date(Date.now() - 60_000))));
    if (n >= 3) return { error: "You're commenting too fast. Please wait a minute." };
  }
  const links = (content.match(/https?:\/\//g) ?? []).length;
  const status = links > 2 ? "spam" : opts.comment_moderation ? "pending" : "approved";
  await db.insert(schema.comment).values({ postSlug: slug, authorName: name || "Anonymous", authorEmail: email, content, status, ip });
  if (status === "approved") revalidatePath(`/${slug}`);
  return { message: status === "approved" ? "Thanks for your comment!" : "Thanks! Your comment is awaiting moderation." };
}
