import type { ReactElement, ReactNode } from "react";
import { baseMetadata, socialCards, type SocialImage } from "@/lib/site-metadata";
import { profile } from "@/data/portfolio";
import { MENU_SCRIPT } from "@/components/Menu";
import { MARK_SIGNED_IN } from "@nl/lib/account";
import { BASE, DESCRIPTION, IMAGE, TITLE } from "./books";
import { assets } from "./data";

// The wiki is served as finished HTML: no React in the browser, only the search
// box's own small script. So its pages are route handlers, not page.tsx files,
// and this writes the <head> that Next's metadata would.

const SITE = "https://sidhxntt.dev";

// Chromium gets a page ready while a reader's pointer rests on its link.
const SPECULATION = JSON.stringify({
  prerender: [{ where: { and: [{ href_matches: `${BASE}/*` }, { not: { href_matches: `${BASE}/search*` } }] }, eagerness: "moderate" }],
});

type Props = {
  /** left out on the wiki's own home page */
  title?: string;
  description?: string;
  path: string;
  image?: SocialImage;
  index?: boolean;
  /** the page shows photos from Unsplash */
  photos?: boolean;
  children: ReactNode;
};

export function Document({ title, description = DESCRIPTION, path, image = IMAGE, index = true, photos = false, children }: Props) {
  const files = assets();
  const social = socialCards(title ?? TITLE, description, path, image);
  const og = social.openGraph as { siteName: string; locale: string };
  const picture = image.url.startsWith("/") ? `${SITE}${image.url}` : image.url;
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{title ? `${title} — ${TITLE}` : TITLE}</title>
        <link rel="preload" href={files.font} as="font" type="font/woff2" crossOrigin="" />
        <link rel="stylesheet" href={files.style} />
        {photos && <link rel="preconnect" href="https://images.unsplash.com" />}
        <script dangerouslySetInnerHTML={{ __html: `${MARK_SIGNED_IN};${MENU_SCRIPT}` }} />
        <script defer src={files.script} data-light={files.light} data-full={files.full} data-account={files.account} />
        <meta name="description" content={description} />
        <meta name="theme-color" content="#f1f2ee" />
        <meta name="robots" content={index ? "index, follow" : "noindex"} />
        {index && <meta name="googlebot" content="index, follow, max-video-preview:-1, max-image-preview:large, max-snippet:-1" />}
        <link rel="author" href={SITE} />
        <meta name="author" content={profile.name} />
        <meta name="creator" content={profile.name} />
        <meta name="publisher" content={profile.name} />
        <meta name="category" content={baseMetadata.category ?? undefined} />
        <link rel="canonical" href={`${SITE}${path}`} />
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="icon" href={files.icon} sizes="64x64" type="image/png" />
        <link rel="apple-touch-icon" href="/apple-icon.png" sizes="180x180" type="image/png" />
        <meta property="og:type" content="website" />
        <meta property="og:title" content={title ?? TITLE} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={`${SITE}${path}`} />
        <meta property="og:site_name" content={og.siteName} />
        <meta property="og:locale" content={og.locale} />
        <meta property="og:image" content={picture} />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        {image.alt && <meta property="og:image:alt" content={image.alt} />}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:site" content="@sidhxntt" />
        <meta name="twitter:creator" content="@sidhxntt" />
        <meta name="twitter:title" content={title ?? TITLE} />
        <meta name="twitter:description" content={description} />
        <meta name="twitter:image" content={picture} />
        {image.alt && <meta name="twitter:image:alt" content={image.alt} />}
        <script type="speculationrules" dangerouslySetInnerHTML={{ __html: SPECULATION }} />
      </head>
      <body className="wiki nb-page">
        <a className="skip" href="#main">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}

/** A route's answer: the page as plain HTML. */
export async function html(page: ReactElement): Promise<Response> {
  // Next allows this import in a route handler only when it's a dynamic one
  const { renderToStaticMarkup } = await import("react-dom/server");
  return new Response(`<!DOCTYPE html>${renderToStaticMarkup(page)}`, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      // Netlify keeps the page until the next deploy; browsers ask whether it changed
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
