import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/newsletter/admin", "/newsletter/profile"],
    },
    sitemap: ["https://sidhxntt.dev/sitemap.xml", "https://sidhxntt.dev/wiki/sitemap.xml"],
  };
}
