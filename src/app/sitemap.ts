import type { MetadataRoute } from "next";
import { api } from "@nl-convex/_generated/api";
import { href } from "@nl/lib/config";
import { load } from "@nl/lib/server";
import { BASE, BOOKS, pageHref } from "@wiki/books";

const SITE = "https://sidhxntt.dev";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = new Date();
  // every published newsletter entry (skipped if the newsletter isn't connected)
  const posts = await load(api.posts.published, {});
  const wiki = await Promise.all(BOOKS.map((b) => load(api.wiki.book, { book: b.slug })));
  return [
    { url: SITE, lastModified, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE}/newsletter`, lastModified, changeFrequency: "weekly", priority: 0.8 },
    ...[BASE, ...BOOKS.map((b) => `${BASE}/${b.slug}`)].map((path) => ({ url: `${SITE}${path}`, changeFrequency: "monthly" as const, priority: 0.8 })),
    ...wiki.flatMap((res) =>
      res.ok ? res.data.map((p) => ({ url: `${SITE}${pageHref(p)}`, changeFrequency: "yearly" as const, priority: 0.7 })) : [],
    ),
    ...(posts.ok
      ? posts.data.map((p) => ({
          url: `${SITE}${href(p.path)}`,
          lastModified: p.publishedAt ? new Date(p.publishedAt) : lastModified,
          changeFrequency: "monthly" as const,
          priority: p.kind === "post" ? 0.7 : 0.6,
        }))
      : []),
  ];
}
