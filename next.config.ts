import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // the app has two root layouts (the site and the newsletter), so the 404
    // page lives in src/app/global-not-found.tsx.
    globalNotFound: true,
  },
  // The wiki's pictures, styles and search index have their content's hash in
  // their name, so browsers never need to ask again. Netlify serves public/
  // without Next: the same rule is in netlify.toml.
  headers: async () => [
    {
      source: "/wiki/:kind(assets|pictures|covers)/:file",
      headers: [
        { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        { key: "X-Content-Type-Options", value: "nosniff" },
      ],
    },
    {
      // opened on its own, a drawing may style itself and nothing else
      source: "/wiki/pictures/:file",
      headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; style-src 'unsafe-inline'; sandbox" }],
    },
  ],
};

export default nextConfig;
