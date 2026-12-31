import type { MetadataRoute } from "next";
import { BASE, BOOKS, pageHref } from "@wiki/books";
import { allPages } from "@wiki/data";

const SITE = "https://sidhxntt.dev";

// /wiki/sitemap.xml, apart from the site's own: that one is refreshed while the
// site runs, and this one never changes between builds.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...[BASE, ...BOOKS.map((b) => `${BASE}/${b.slug}`)].map((path) => ({ url: `${SITE}${path}`, changeFrequency: "monthly" as const, priority: 0.8 })),
    ...allPages().map((p) => ({ url: `${SITE}${pageHref(p)}`, changeFrequency: "yearly" as const, priority: 0.7 })),
  ];
}
